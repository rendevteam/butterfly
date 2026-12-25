/**
 * history.ts — historial de tareas compartido con la extensión (C33.10, 2026-12-23)
 *
 * Mismo formato y mismos archivos que TaskHistoryStore (src/core/task-persistence):
 *   <base>/tasks/<id>/history_item.json   ficha de la tarea (fuente de verdad)
 *   <base>/tasks/<id>/ui_messages.json, api_conversation_history.json…  (los escribe el motor)
 *   <base>/tasks/_index.json              caché que VS Code lee al abrir
 *
 * No se usa TaskHistoryStore: guarda en memoria las fichas de los demás y reescribe el
 * índice con ellas. VS Code puede estar abierto a la vez, así que aquí se lee siempre del
 * disco y en el índice solo se cambia la tarea propia. La extensión detecta las tareas
 * nuevas por el cambio en la carpeta.
 *
 * C33.11 / C34.01: cada CLI comparte el historial de su propia extensión (product.ts): la
 * beta con la beta y producción con producción. Las tareas que el CLI guardaba en su carpeta
 * se importan ahí; los originales quedan como respaldo. Sin la extensión instalada, el
 * historial es la carpeta del CLI.
 */

import * as fs from "node:fs/promises"
import * as fsSync from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import type { ClineMessage, HistoryItem } from "@ren-code/types"

import { readTaskMessages } from "../core/task-persistence/taskMessages"
import { taskMetadata } from "../core/task-persistence/taskMetadata"
import { ShadowCheckpointService } from "../services/checkpoints/ShadowCheckpointService"
import { combineApiRequests } from "../shared/combineApiRequests"
import { combineCommandSequences } from "../shared/combineCommandSequences"
import { getApiMetrics } from "../shared/getApiMetrics"
import { GlobalFileNames } from "../shared/globalFileNames"
import { safeWriteJson } from "../utils/safeWriteJson"
import { EXTENSION } from "./product"
import { CLI_STORAGE_PATH } from "./vscode-shim"

/** Marca una tarea de la carpeta del CLI ya importada (si se borra en VS Code, no debe volver). */
const IMPORTED = ".importada"
/** Una tarea escrita hace menos puede estar abierta en otro CLI: se importa después. */
const IDLE_MS = 2 * 60_000
const INDEX_DELAY_MS = 1000

interface Source {
	/** Carpeta que contiene `tasks/`. */
	base: string
	/** globalStorage de la extensión (checkpoints); igual a `base` salvo ruta personalizada. */
	globalDir: string
}

/** Carpetas de datos de VS Code: remoto (vscode-server) y de escritorio. */
function vscodeUserDirs(): Array<{ user: string; settings: string[] }> {
	const home = os.homedir()
	const servers = [".vscode-server", ".vscode-server-insiders"].map((d) => path.join(home, d))
	if (process.env.VSCODE_AGENT_FOLDER) servers.unshift(process.env.VSCODE_AGENT_FOLDER)
	const config =
		process.platform === "darwin"
			? path.join(home, "Library", "Application Support")
			: process.platform === "win32"
				? (process.env.APPDATA ?? path.join(home, "AppData", "Roaming"))
				: (process.env.XDG_CONFIG_HOME ?? path.join(home, ".config"))
	return [
		...servers.map((d) => ({
			user: path.join(d, "data", "User"),
			settings: [path.join(d, "data", "Machine", "settings.json")],
		})),
		...["Code", "Code - Insiders", "VSCodium"].map((n) => path.join(config, n, "User")).map((user) => ({
			user,
			settings: [path.join(user, "settings.json")],
		})),
	]
}

/** Ajuste `<extensión>.customStoragePath`, si el usuario movió los datos. */
function customStoragePath(settings: string[], section: string): string | undefined {
	for (const file of settings) {
		try {
			// settings.json admite comentarios: se busca la clave sin analizar el archivo.
			const re = new RegExp(`^\\s*"${section}\\.customStoragePath"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")`, "m")
			const found = re.exec(fsSync.readFileSync(file, "utf8"))
			const value = found && (JSON.parse(found[1]) as string)
			if (value && fsSync.existsSync(value)) return value
		} catch {
			/* sin ajustes */
		}
	}
	return undefined
}

function findSources(): Source[] {
	const own = { base: CLI_STORAGE_PATH, globalDir: CLI_STORAGE_PATH }
	if (process.env.RENCLI_HISTORY_DIR) {
		const dir = path.resolve(process.env.RENCLI_HISTORY_DIR)
		return [{ base: dir, globalDir: dir }, own]
	}
	// Con un almacén aparte (pruebas) no se tocan los datos reales de la extensión.
	if (process.env.RENCLI_STORAGE_DIR) return [own]
	// La extensión puede estar en varios VS Code (remoto, escritorio, Insiders): la que más se usa.
	const found = vscodeUserDirs()
		.map(({ user, settings }) => ({ globalDir: path.join(user, "globalStorage", EXTENSION.id), settings }))
		.filter(({ globalDir }) => fsSync.existsSync(globalDir))
		.map((f) => ({ ...f, used: lastUse(f.globalDir) }))
		.sort((a, b) => b.used - a.used)[0]
	if (!found) return [own]
	return [{ base: customStoragePath(found.settings, EXTENSION.section) ?? found.globalDir, globalDir: found.globalDir }, own]
}

/** La extensión renueva su caché en cada arranque. */
function lastUse(globalDir: string): number {
	const times = fsSync.readdirSync(globalDir).map((n) => fsSync.statSync(path.join(globalDir, n)).mtimeMs)
	return Math.max(0, ...times)
}

export interface OpenedTask {
	item: HistoryItem
	messages: ClineMessage[]
	/** Hay conversación con el modelo: se puede continuar. */
	resumable: boolean
	usage: { tokensIn: number; tokensOut: number; contextTokens: number; cost: number }
}

const validId = (id: string) => /^[\w-]+$/.test(id)

async function readJson(file: string): Promise<any> {
	try {
		return JSON.parse(await fs.readFile(file, "utf8"))
	} catch {
		return undefined
	}
}

export class TaskHistory {
	private readonly sources: Source[]
	private readonly primary: Source
	private items = new Map<string, HistoryItem>()
	private homes = new Map<string, Source>()
	private queue: Promise<unknown> = Promise.resolve()
	/** Cambios pendientes del índice, por fuente (null = borrada). */
	private dirty = new Map<Source, Map<string, HistoryItem | null>>()
	private indexTimer?: NodeJS.Timeout

	constructor(sources: Source[] = findSources()) {
		this.sources = sources
		this.primary = sources[0]
	}

	/** Lee del disco todas las fichas. Se repite al abrir la lista: VS Code pudo cambiarlas. */
	async load(): Promise<void> {
		await this.enqueue(() => this.readAll())
	}

	private async readAll(): Promise<void> {
		await this.recoverOwnTasks().catch((error) => console.error("[TaskHistory] recuperación:", error))
		await this.importOwnTasks().catch((error) => console.error("[TaskHistory] importación:", error))
		const items = new Map<string, HistoryItem>()
		const homes = new Map<string, Source>()
		for (const source of this.sources) {
			const tasksDir = path.join(source.base, "tasks")
			const names = (await fs.readdir(tasksDir).catch(() => [] as string[])).filter(
				(n) => validId(n) && !fsSync.existsSync(path.join(tasksDir, n, IMPORTED)),
			)
			const read = await Promise.all(names.map((n) => readJson(path.join(tasksDir, n, GlobalFileNames.historyItem))))
			for (const item of read as Array<HistoryItem | undefined>) {
				if (!item?.id || !validId(item.id) || !item.ts || !item.task) continue
				if ((items.get(item.id)?.ts ?? 0) >= item.ts) continue
				items.set(item.id, item)
				homes.set(item.id, source)
			}
		}
		// Una tarea recién creada puede no tener ficha todavía.
		for (const [id, home] of this.homes) if (!homes.has(id) && !this.items.has(id)) homes.set(id, home)
		this.items = items
		this.homes = homes
	}

	/** Más recientes primero. */
	getAll = (): HistoryItem[] => [...this.items.values()].sort((a, b) => b.ts - a.ts)
	get = (id: string): HistoryItem | undefined => this.items.get(id)
	latest = (workspace: string): HistoryItem | undefined => this.getAll().find((i) => i.workspace === workspace && !i.parentTaskId)

	/** Carpeta base donde vive la tarea; sin id o si es nueva, donde se crean. */
	baseFor(id?: string): string {
		return ((id && this.homes.get(id)) || this.primary).base
	}

	/** Lo llama el motor cada vez que guarda mensajes. */
	upsert(item: HistoryItem): Promise<void> {
		// Se fija ya: otra tarea reciente en VS Code no debe partir esta en dos carpetas.
		const source = this.homes.get(item.id) ?? this.primary
		this.homes.set(item.id, source)
		return this.enqueue(async () => {
			if (!validId(item.id)) return
			const file = path.join(source.base, "tasks", item.id, GlobalFileNames.historyItem)
			// Destacado, título, etc. pudieron cambiar en VS Code.
			const merged = { ...((await readJson(file)) ?? this.items.get(item.id)), ...item } as HistoryItem
			await safeWriteJson(file, merged)
			this.items.set(item.id, merged)
			this.markIndex(source, item.id, merged)
		})
	}

	/**
	 * true si la tarea avanzó en VS Code desde lo último que se leyó o guardó aquí. En la
	 * cola: una escritura propia a medias no cuenta como ajena.
	 */
	async changedElsewhere(id: string): Promise<boolean> {
		return !!(await this.enqueue(async () => {
			const known = this.items.get(id)
			const disk = known && ((await readJson(this.itemFile(id))) as HistoryItem | undefined)
			return !!disk && disk.ts > known.ts
		}))
	}

	/** Mensajes guardados, para no pisarlos con los de memoria al cerrar una tarea. */
	messagesOf = (id: string): Promise<ClineMessage[]> => readTaskMessages({ taskId: id, globalStoragePath: this.baseFor(id) })

	private itemFile = (id: string) => path.join(this.baseFor(id), "tasks", id, GlobalFileNames.historyItem)

	async update(id: string, patch: Partial<HistoryItem>): Promise<void> {
		const item = this.items.get(id)
		if (!item) return
		// Solo los campos cambiados sobre lo que haya en disco.
		await this.upsert({ id, ...patch } as HistoryItem)
	}

	/** La tarea y sus subtareas, como en la extensión. */
	withSubtasks(id: string): string[] {
		const out = new Set<string>()
		const visit = (t: string) => {
			if (out.has(t)) return
			out.add(t)
			for (const child of this.items.get(t)?.childIds ?? []) visit(child)
		}
		visit(id)
		return [...out]
	}

	/** Borra tarea y subtareas: ficha, conversación y su rama de checkpoints. */
	async delete(id: string): Promise<void> {
		const ids = this.withSubtasks(id)
		await this.enqueue(async () => {
			for (const taskId of ids) {
				const source = this.homes.get(taskId)
				if (!source || !validId(taskId)) continue
				const workspaceDir = this.items.get(taskId)?.workspace
				if (workspaceDir && fsSync.existsSync(path.join(source.globalDir, "checkpoints"))) {
					await ShadowCheckpointService.deleteTask({ taskId, globalStorageDir: source.globalDir, workspaceDir }).catch(
						(error) => console.error("[TaskHistory] checkpoints:", error),
					)
				}
				await fs.rm(path.join(source.base, "tasks", taskId), { recursive: true, force: true })
				this.items.delete(taskId)
				this.homes.delete(taskId)
				this.markIndex(source, taskId, null)
			}
		})
		await this.flush()
	}

	async open(id: string): Promise<OpenedTask | undefined> {
		const known = this.items.get(id)
		if (!known) return undefined
		const item = ((await readJson(this.itemFile(id))) as HistoryItem | undefined) ?? known
		this.items.set(id, item)
		const base = this.baseFor(id)
		const messages = await this.messagesOf(id)
		const api = await readJson(path.join(base, "tasks", id, GlobalFileNames.apiConversationHistory))
		const m = getApiMetrics(combineApiRequests(combineCommandSequences(messages.slice(1))))
		return {
			item,
			messages,
			resumable: Array.isArray(api) && api.length > 0,
			usage: {
				tokensIn: m.totalTokensIn,
				tokensOut: m.totalTokensOut,
				contextTokens: m.contextTokens,
				cost: m.totalCost,
			},
		}
	}

	/** Escribe lo pendiente (al salir). */
	async flush(): Promise<void> {
		clearTimeout(this.indexTimer)
		this.indexTimer = undefined
		await this.enqueue(async () => {
			for (const [source, changes] of this.dirty) {
				this.dirty.delete(source)
				const file = path.join(source.base, "tasks", GlobalFileNames.historyIndex)
				const index = await readJson(file)
				const entries: HistoryItem[] = Array.isArray(index?.entries) ? index.entries : []
				const next = entries.filter((e) => e?.id && !changes.has(e.id))
				for (const item of changes.values()) if (item) next.push(item)
				next.sort((a, b) => b.ts - a.ts)
				await safeWriteJson(file, { version: 1, updatedAt: Date.now(), entries: next })
			}
		})
	}

	private markIndex(source: Source, id: string, item: HistoryItem | null): void {
		if (!this.dirty.has(source)) this.dirty.set(source, new Map())
		this.dirty.get(source)!.set(id, item)
		this.indexTimer ??= setTimeout(() => void this.flush(), INDEX_DELAY_MS)
	}

	private enqueue<T>(fn: () => Promise<T>): Promise<T | undefined> {
		const run = this.queue.then(fn).catch((error) => {
			console.error("[TaskHistory]", error)
			return undefined
		})
		this.queue = run
		return run
	}

	/** Copia a la extensión las tareas de la carpeta del CLI y las marca; no borra los originales. */
	private async importOwnTasks(): Promise<void> {
		if (this.primary.base === CLI_STORAGE_PATH) return
		const from = path.join(CLI_STORAGE_PATH, "tasks")
		const to = path.join(this.primary.base, "tasks")
		for (const id of (await fs.readdir(from).catch(() => [] as string[])).filter(validId)) {
			const dir = path.join(from, id)
			const item = (await readJson(path.join(dir, GlobalFileNames.historyItem))) as HistoryItem | undefined
			if (!item || item.id !== id || fsSync.existsSync(path.join(dir, IMPORTED))) continue
			const messages = await fs.stat(path.join(dir, GlobalFileNames.uiMessages)).catch(() => undefined)
			if (!messages || Date.now() - messages.mtimeMs < IDLE_MS) continue
			const target = path.join(to, id)
			if (!fsSync.existsSync(target)) {
				// Con nombre oculto hasta estar completa: VS Code puede estar leyendo la carpeta.
				const partial = path.join(to, `.${id}.${process.pid}`)
				await fs.cp(dir, partial, { recursive: true })
				await fs.rename(partial, target)
				this.markIndex(this.primary, id, item)
			}
			await fs.writeFile(path.join(dir, IMPORTED), "")
			this.homes.delete(id)
		}
	}

	/**
	 * Las tareas del CLI anteriores a C33.10 no tienen ficha: se crea a partir de sus
	 * mensajes. La carpeta de trabajo sale del contexto que se envió al modelo.
	 */
	private async recoverOwnTasks(): Promise<void> {
		const tasksDir = path.join(CLI_STORAGE_PATH, "tasks")
		for (const id of (await fs.readdir(tasksDir).catch(() => [] as string[])).filter(validId)) {
			const dir = path.join(tasksDir, id)
			const file = path.join(dir, GlobalFileNames.historyItem)
			if (fsSync.existsSync(file)) continue
			const api = await fs.readFile(path.join(dir, GlobalFileNames.apiConversationHistory), "utf8").catch(() => "")
			const messages = await readJson(path.join(dir, GlobalFileNames.uiMessages))
			if (!api || !Array.isArray(messages) || messages.length === 0) continue
			const workspace = /# Current Workspace Directory \((.+?)\) Files/.exec(api)?.[1] ?? ""
			const { historyItem } = await taskMetadata({
				taskId: id,
				taskNumber: 1,
				messages,
				globalStoragePath: CLI_STORAGE_PATH,
				workspace,
				mode: "code",
			})
			await safeWriteJson(file, historyItem)
		}
	}
}

/** "hace 5 min", "ayer", "12/11/2026". */
export function timeAgo(ts: number, now = Date.now()): string {
	const min = Math.floor((now - ts) / 60_000)
	if (min < 1) return "ahora"
	if (min < 60) return `hace ${min} min`
	const hours = Math.floor(min / 60)
	if (hours < 24) return `hace ${hours} h`
	const days = Math.floor(hours / 24)
	if (days === 1) return "ayer"
	return days < 30 ? `hace ${days} días` : new Date(ts).toLocaleDateString("es")
}

/** Título de una línea para listas. */
export const taskTitle = (item: HistoryItem): string => (item.title || item.task).replace(/\s+/g, " ").trim()

/** Una tarea a la espera de otra solo puede seguir donde existen las subtareas. */
export function delegationBlock(item: HistoryItem, get: (id: string) => HistoryItem | undefined): boolean {
	if (item.status === "delegated") return true
	return !!item.parentTaskId && get(item.parentTaskId)?.awaitingChildId === item.id
}
