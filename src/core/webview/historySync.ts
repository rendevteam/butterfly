/**
 * historySync.ts — historial compartido con Butterfly CLI (C33.11, 2026-12-23)
 *
 * El CLI escribe en la misma carpeta `tasks/`. TaskHistoryStore detecta tareas nuevas o
 * borradas, pero no vuelve a leer las que ya conoce ni avisa a la vista. Aquí:
 *   1. se releen las fichas que cambiaron fuera y se actualiza la lista;
 *   2. si cambió la tarea abierta (y no está trabajando), se vuelve a cargar cuando el
 *      CLI deja de escribir: con los mensajes viejos en memoria pisaría los nuevos.
 */

import * as fs from "fs"
import * as fsp from "fs/promises"
import * as path from "path"

import { TaskStatus, type HistoryItem } from "@ren-code/types"

import { GlobalFileNames } from "../../shared/globalFileNames"
import { getStorageBasePath } from "../../utils/storage"
import { readTaskMessages } from "../task-persistence/taskMessages"
import type { Task } from "../task/Task"

const DEBOUNCE_MS = 700
/** Sin cambios durante este tiempo: el CLI terminó su turno. */
const QUIET_MS = 5000

export interface HistorySyncHost {
	globalStoragePath: string
	store: {
		initialized: Promise<void>
		get(id: string): HistoryItem | undefined
		getAll(): HistoryItem[]
		invalidate(id: string): Promise<void>
	}
	getCurrentTask(): Task | undefined
	/** Publica la lista en la vista. */
	broadcast(): Promise<void>
	/** Vuelve a cargar la tarea abierta desde el disco. */
	reopen(item: HistoryItem, task: Task): Promise<void>
	log(message: string): void
}

export class HistorySync {
	private watcher?: fs.FSWatcher
	private timer?: NodeJS.Timeout
	private quietTimer?: NodeJS.Timeout
	private running: Promise<void> = Promise.resolve()
	private disposed = false
	/** Tareas ya vistas. El propio almacén añade y quita tareas sin avisar a la vista. */
	private seen?: Set<string>

	constructor(private readonly host: HistorySyncHost) {}

	async start(): Promise<void> {
		await this.host.store.initialized
		this.seen = this.storeIds()
		const dir = await this.tasksDir()
		await fsp.mkdir(dir, { recursive: true })
		if (this.disposed) return
		// Quien cambia una ficha reescribe también `_index.json`, que está en esta carpeta.
		this.watcher = fs.watch(dir, () => {
			clearTimeout(this.timer)
			this.timer = setTimeout(() => void this.sync(), DEBOUNCE_MS)
		})
		this.watcher.on("error", (error) => this.host.log(`[HistorySync] ${error.message}`))
	}

	dispose(): void {
		this.disposed = true
		clearTimeout(this.timer)
		clearTimeout(this.quietTimer)
		this.watcher?.close()
	}

	/** Compara las fichas del disco con las conocidas. Las llamadas van en serie. */
	sync(): Promise<void> {
		this.running = this.running
			.then(() => this.syncNow())
			.catch((error) => this.host.log(`[HistorySync] ${error instanceof Error ? error.message : String(error)}`))
		return this.running
	}

	private async syncNow(): Promise<void> {
		const dir = await this.tasksDir()
		const names = (await fsp.readdir(dir)).filter((n) => !n.startsWith("_") && !n.startsWith("."))
		const known = this.storeIds()
		const seen = this.seen ?? new Set(known)
		let changed = false
		for (const id of names) {
			known.delete(id)
			const disk = await this.readItem(dir, id)
			const cached = this.host.store.get(id)
			if (!disk || (cached && JSON.stringify(cached) === JSON.stringify(disk))) continue
			const advanced = !!cached && disk.ts > cached.ts
			await this.host.store.invalidate(id)
			changed = true
			if (advanced && this.host.getCurrentTask()?.taskId === id) await this.currentTaskAdvanced(id)
		}
		for (const id of known) {
			await this.host.store.invalidate(id)
			changed = true
		}
		this.seen = this.storeIds()
		if (this.seen.size !== seen.size || [...this.seen].some((id) => !seen.has(id))) changed = true
		if (changed && !this.disposed) await this.host.broadcast()
	}

	private storeIds = (): Set<string> => new Set(this.host.store.getAll().map((i) => i.id))

	private async currentTaskAdvanced(id: string): Promise<void> {
		const task = this.host.getCurrentTask()
		// Trabajando aquí: es la propia extensión (o ambos a la vez) y no se interrumpe.
		if (!task || task.taskStatus === TaskStatus.Running) return
		// Al cerrarla se guardan los mensajes en memoria: que sean ya los nuevos.
		await this.loadMessages(task)
		clearTimeout(this.quietTimer)
		this.quietTimer = setTimeout(() => void this.reopen(id), QUIET_MS)
	}

	private async reopen(id: string): Promise<void> {
		const task = this.host.getCurrentTask()
		const item = this.host.store.get(id)
		if (this.disposed || !item || task?.taskId !== id || task.taskStatus === TaskStatus.Running) return
		try {
			await this.loadMessages(task)
			await this.host.reopen(item, task)
		} catch (error) {
			this.host.log(`[HistorySync] reopen: ${error instanceof Error ? error.message : String(error)}`)
		}
	}

	private async loadMessages(task: Task): Promise<void> {
		const messages = await readTaskMessages({ taskId: task.taskId, globalStoragePath: this.host.globalStoragePath })
		if (messages.length > 0) task.clineMessages = messages
	}

	private async readItem(dir: string, id: string): Promise<HistoryItem | undefined> {
		try {
			const item = JSON.parse(await fsp.readFile(path.join(dir, id, GlobalFileNames.historyItem), "utf8"))
			return item?.id === id ? item : undefined
		} catch {
			return undefined
		}
	}

	private async tasksDir(): Promise<string> {
		return path.join(await getStorageBasePath(this.host.globalStoragePath), "tasks")
	}
}
