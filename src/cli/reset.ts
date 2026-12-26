/**
 * reset.ts — Comenzar desde 0 en el CLI (C33.03, 2026-12-23)
 *
 * Misma lógica que el reset de la extensión (C32):
 *   - SIEMPRE se borra la configuración del CLI (settings.json con identidad,
 *     proveedor y API key; last-state.json legacy; settings/). Borrado
 *     definitivo, como los secretos en la extensión: la API key no va a la papelera.
 *   - Se PREGUNTA por cada categoría de archivos: comandos, skills, reglas y
 *     resúmenes (~/.butterfly, COMPARTIDOS con la extensión) y el historial de
 *     tareas del CLI (~/.rencli/tasks).
 *   - Papelera (freedesktop, solo Linux) o borrado definitivo. Si la papelera
 *     falla, la ruta queda intacta y se informa.
 *
 * No modifica src/core: reutiliza las funciones exportadas de resetFiles.ts.
 */

import * as fs from "node:fs/promises"
import { existsSync } from "node:fs"
import * as path from "node:path"

import type { ResetCategory, ResetInventoryEntry } from "@ren-code/types"

import { collectResetInventory, moveToFreedesktopTrash } from "../core/webview/resetFiles"
import { CLI_STORAGE_PATH } from "./vscode-shim"
import { INSTRUCTIONS_FILE, reloadConfig } from "./config"

/** Categorías que ofrece el CLI (sin MCP: el CLI no lo usa). */
export const CLI_RESET_CATEGORIES: ResetCategory[] = ["commands", "skills", "rules", "summaries", "taskHistory"]

/** Categorías compartidas con la extensión de VS Code (~/.butterfly). */
export const SHARED_CATEGORIES: ResetCategory[] = ["commands", "skills", "rules", "summaries"]

export const CATEGORY_LABELS: Record<ResetCategory, string> = {
	commands: "Comandos de barra",
	skills: "Skills",
	rules: "Reglas",
	summaries: "Resúmenes",
	mcp: "Servidores MCP",
	taskHistory: "Historial de tareas del CLI",
}

/** La papelera propia solo existe en Linux (freedesktop). */
export const trashAvailable = (): boolean => process.platform === "linux"

/** Archivos del CLI que siempre se borran. */
export const ALWAYS_PATHS = [
	path.join(CLI_STORAGE_PATH, "settings.json"),
	path.join(CLI_STORAGE_PATH, "last-state.json"),
	path.join(CLI_STORAGE_PATH, "settings"),
]

async function countDirs(dir: string): Promise<number> {
	try {
		return (await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).length
	} catch {
		return 0
	}
}

export async function collectCliResetInventory(): Promise<ResetInventoryEntry[]> {
	const tasksDir = path.join(CLI_STORAGE_PATH, "tasks")
	const entries = await collectResetInventory({
		globalStoragePath: CLI_STORAGE_PATH,
		taskCount: await countDirs(tasksDir),
	})
	return entries.filter((e) => CLI_RESET_CATEGORIES.includes(e.category))
}

export interface CliResetFailure {
	path: string
	reason: string
}

export async function runCliReset(
	entries: ResetInventoryEntry[],
	categories: ResetCategory[],
	useTrash: boolean,
): Promise<CliResetFailure[]> {
	const failed: CliResetFailure[] = []
	const remove = async (p: string, trash: boolean) => {
		try {
			if (trash) {
				if (!trashAvailable()) throw new Error("no hay papelera disponible en este sistema")
				await moveToFreedesktopTrash(p)
			} else {
				await fs.rm(p, { recursive: true, force: true })
			}
		} catch (error) {
			failed.push({ path: p, reason: error instanceof Error ? error.message : String(error) })
		}
	}

	for (const entry of entries) {
		if (!categories.includes(entry.category)) continue
		for (const p of entry.paths) await remove(p, useTrash)
	}
	// C35.09: las escribió el usuario: a la papelera si la hay, aunque no quede nada marcado.
	if (existsSync(INSTRUCTIONS_FILE)) await remove(INSTRUCTIONS_FILE, trashAvailable())
	for (const p of ALWAYS_PATHS) await remove(p, false)

	reloadConfig()
	return failed
}
