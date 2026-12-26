// C32.01 (2026-12-23): Reset desde 0 — inventario y borrado de la configuración
// basada en archivos. Solo rutas GLOBALES: los archivos de cada proyecto
// (.butterfly/, .butterflymodes, AGENTS.md) pertenecen al repo, y ~/.agents lo comparten
// otras herramientas de IA, así que nunca se tocan.

import * as path from "path"
import * as os from "os"
import fs from "fs/promises"
import * as vscode from "vscode"

import type { ResetCategory, ResetInventoryEntry } from "@ren-code/types"

import { getGlobalRooDirectory } from "../../services/roo-config"
import { GlobalFileNames } from "../../shared/globalFileNames"
import { getStorageBasePath } from "../../utils/storage"

export interface ResetFileContext {
	/** globalStorageUri.fsPath de la extensión. */
	globalStoragePath: string
	/** Cantidad de tareas en el historial (TaskHistoryStore). */
	taskCount: number
}

async function exists(p: string): Promise<boolean> {
	try {
		await fs.access(p)
		return true
	} catch {
		return false
	}
}

async function countEntries(dir: string): Promise<number> {
	try {
		return (await fs.readdir(dir)).length
	} catch {
		return 0
	}
}

/** Carpetas `<prefijo>` y `<prefijo>-<modo>` dentro de ~/.butterfly. */
async function prefixedDirs(base: string, prefix: string): Promise<string[]> {
	try {
		const entries = await fs.readdir(base, { withFileTypes: true })
		return entries
			.filter((e) => e.isDirectory() && (e.name === prefix || e.name.startsWith(`${prefix}-`)))
			.map((e) => path.join(base, e.name))
	} catch {
		return []
	}
}

/**
 * Rutas que se borrarían por categoría. Se calcula ANTES de restablecer el estado,
 * porque la ruta de almacenamiento puede depender de `customStoragePath`.
 */
export async function collectResetInventory(ctx: ResetFileContext): Promise<ResetInventoryEntry[]> {
	const globalDir = getGlobalRooDirectory()
	const basePath = await getStorageBasePath(ctx.globalStoragePath)

	const dirEntry = async (category: ResetCategory, dirs: string[]): Promise<ResetInventoryEntry> => {
		const existing: string[] = []
		let count = 0
		for (const dir of dirs) {
			if (await exists(dir)) {
				existing.push(dir)
				count += await countEntries(dir)
			}
		}
		return { category, paths: existing, count }
	}

	const mcpFile = path.join(basePath, "settings", GlobalFileNames.mcpSettings)
	const tasksDir = path.join(basePath, "tasks")

	return [
		await dirEntry("commands", [path.join(globalDir, "commands")]),
		await dirEntry("skills", await prefixedDirs(globalDir, "skills")),
		await dirEntry("rules", await prefixedDirs(globalDir, "rules")),
		await dirEntry("summaries", [path.join(globalDir, "summaries")]),
		{ category: "mcp", paths: (await exists(mcpFile)) ? [mcpFile] : [], count: (await exists(mcpFile)) ? 1 : 0 },
		{ category: "taskHistory", paths: (await exists(tasksDir)) ? [tasksDir] : [], count: ctx.taskCount },
	]
}

// ──────────────────────────────────────────────────────────────────────────────
// C32.03 (2026-12-23): Papelera freedesktop propia.
// En sesiones remotas (Remote-SSH, WSL, contenedores) el sistema de archivos de
// VS Code Server no tiene papelera y `useTrash` falla. En Linux movemos nosotros
// el archivo a la papelera del usuario según la especificación freedesktop.org
// (la misma que usan GNOME/KDE), para que siga siendo recuperable.
// ──────────────────────────────────────────────────────────────────────────────

/** `$XDG_DATA_HOME/Trash` o `~/.local/share/Trash`. */
export function getFreedesktopTrashDir(): string {
	const dataHome = process.env.XDG_DATA_HOME?.trim() || path.join(os.homedir(), ".local", "share")
	return path.join(dataHome, "Trash")
}

/** Fecha local `YYYY-MM-DDThh:mm:ss` (formato de DeletionDate). */
function trashDate(d: Date): string {
	const p = (n: number) => String(n).padStart(2, "0")
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** Ruta absoluta escapada por segmento (RFC 2396), como pide `Path=`. */
function trashInfoPath(p: string): string {
	return p.split("/").map(encodeURIComponent).join("/")
}

/**
 * Mueve `target` a la papelera freedesktop. Reserva el nombre creando primero el
 * `.trashinfo` con O_EXCL y luego hace `rename`; si el rename falla (p. ej. EXDEV,
 * otra partición) borra el `.trashinfo` y relanza: el original queda intacto.
 */
export async function moveToFreedesktopTrash(target: string, trashDir = getFreedesktopTrashDir()): Promise<string> {
	const filesDir = path.join(trashDir, "files")
	const infoDir = path.join(trashDir, "info")
	await fs.mkdir(filesDir, { recursive: true, mode: 0o700 })
	await fs.mkdir(infoDir, { recursive: true, mode: 0o700 })

	const base = path.basename(target)
	const info = `[Trash Info]\nPath=${trashInfoPath(target)}\nDeletionDate=${trashDate(new Date())}\n`

	for (let i = 1; i < 1000; i++) {
		const name = i === 1 ? base : `${base}.${i}`
		const infoPath = path.join(infoDir, `${name}.trashinfo`)
		const destPath = path.join(filesDir, name)
		if (await exists(destPath)) {
			continue
		}
		try {
			await fs.writeFile(infoPath, info, { flag: "wx" })
		} catch (error: any) {
			if (error?.code === "EEXIST") {
				continue
			}
			throw error
		}
		try {
			await fs.rename(target, destPath)
			return destPath
		} catch (error) {
			await fs.rm(infoPath, { force: true })
			throw error
		}
	}
	throw new Error(`No hay un nombre libre en la papelera para ${base}`)
}

/** En remoto + Linux, VS Code no ofrece papelera: usamos la freedesktop. */
function shouldUseFreedesktopTrash(): boolean {
	return process.platform === "linux" && !!vscode.env.remoteName
}

export interface ResetPathFailure {
	path: string
	reason: string
}

/**
 * Borra las rutas de las categorías elegidas. Con `useTrash`, si la papelera falla
 * la ruta NO se borra de forma definitiva: se reporta como fallida con su motivo.
 */
export async function removeResetPaths(
	entries: ResetInventoryEntry[],
	categories: ResetCategory[],
	useTrash: boolean,
): Promise<ResetPathFailure[]> {
	const failed: ResetPathFailure[] = []
	const ownTrash = useTrash && shouldUseFreedesktopTrash()
	for (const entry of entries) {
		if (!categories.includes(entry.category)) {
			continue
		}
		for (const p of entry.paths) {
			try {
				if (ownTrash) {
					await moveToFreedesktopTrash(p)
				} else {
					await vscode.workspace.fs.delete(vscode.Uri.file(p), { recursive: true, useTrash })
				}
			} catch (error) {
				console.error(`[resetState] No se pudo borrar ${p}:`, error)
				failed.push({ path: p, reason: error instanceof Error ? error.message : String(error) })
			}
		}
	}
	return failed
}
