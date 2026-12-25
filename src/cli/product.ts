/**
 * product.ts — qué versión de Butterfly es este CLI (C34.01, 2026-12-23)
 *
 * Producción y beta comparten el código: la identidad sale de src/package.json. Cada CLI
 * usa el historial de su extensión y su propia carpeta de datos.
 */

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { displayName, name, publisher } from "../package.json"

/** "Butterfly CLI" o "Butterfly CLI - Beta". */
export const PRODUCT_NAME = displayName.replace("Butterfly", "Butterfly CLI")

/** Extensión hermana: id de su globalStorage y sección de sus ajustes. */
export const EXTENSION = { id: `${publisher}.${name}`, section: name }

/** Carpeta de producción; antes de C34.01, también la de la beta. */
const PRODUCTION_DIR = ".rencli"
const IMPORTED = ".importada"

/** ~/.rencli en producción, ~/.rencli-beta en la beta. */
export function resolveStorageDir(extensionName = name, home = os.homedir()): string {
	const production = path.join(home, PRODUCTION_DIR)
	const dir = path.join(home, extensionName.replace(/^rencode/, PRODUCTION_DIR))
	if (dir !== production && !fs.existsSync(dir) && fs.existsSync(production)) copyInitialData(production, dir)
	return dir
}

/**
 * Primer arranque de la beta con carpeta propia: parte de una copia, para no perder la
 * configuración. El original no se toca. Las tareas ya importadas a la extensión no se copian.
 */
function copyInitialData(from: string, to: string): void {
	const partial = `${to}.${process.pid}`
	try {
		fs.cpSync(from, partial, {
			recursive: true,
			filter: (source) => !fs.existsSync(path.join(source, IMPORTED)),
		})
		// Incluye la API key: solo para el usuario.
		fs.chmodSync(partial, 0o700)
		fs.renameSync(partial, to)
	} catch {
		// Sin copia (u otro CLI la hizo a la vez) se abre el asistente de configuración.
		fs.rmSync(partial, { recursive: true, force: true })
	}
}
