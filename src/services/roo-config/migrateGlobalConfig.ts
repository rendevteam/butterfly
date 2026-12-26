import * as path from "path"
import * as os from "os"
import * as fs from "fs/promises"
import { randomBytes } from "crypto"

import { CONFIG_DIR_NAME } from "../../shared/configNames"
import { GLOBAL_MIGRATION_MARKER, getLegacyGlobalRooDirectory } from "./index"

/**
 * C39.01 (2026-12-26): copies `~/.rencode` to `~/.butterfly`, once.
 *
 * It copies instead of moving so another installed version that still reads the old
 * folder keeps working, and so nothing of the user is at risk. The copy is prepared in
 * a temporary folder next to the final one: if anything fails, `~/.butterfly` is left as
 * it was and Butterfly keeps using the old folder (see getGlobalRooDirectory).
 */

/** Not copied: git worktrees are registered by absolute path, and the log is disposable. */
const NOT_COPIED = new Set(["worktrees", "cli-debug.log"])

export type MigrationResult = "copied" | "not-needed" | "failed"

async function exists(target: string): Promise<boolean> {
	try {
		await fs.lstat(target)
		return true
	} catch (error) {
		if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) {
			return false
		}
		throw error
	}
}

function writeMarker(dir: string): Promise<void> {
	const text =
		"Butterfly copió aquí el contenido de ~/.rencode. Si borras este archivo y la carpeta anterior\n" +
		"todavía existe, se volverá a copiar lo que falte.\n"
	return fs.writeFile(path.join(dir, GLOBAL_MIGRATION_MARKER), text, "utf-8")
}

/** Moves into `target` whatever it does not have yet. Existing files are never replaced. */
async function mergeMissing(source: string, target: string): Promise<void> {
	for (const entry of await fs.readdir(source, { withFileTypes: true })) {
		const from = path.join(source, entry.name)
		const to = path.join(target, entry.name)

		if (!(await exists(to))) {
			await fs.rename(from, to)
		} else if (entry.isDirectory() && (await fs.stat(to)).isDirectory()) {
			await mergeMissing(from, to)
		}
	}
}

export async function migrateGlobalConfigDirectory(
	log: (message: string) => void = () => {},
): Promise<MigrationResult> {
	const target = path.join(os.homedir(), CONFIG_DIR_NAME)
	const legacy = getLegacyGlobalRooDirectory()
	let staging: string | undefined

	try {
		if (await exists(path.join(target, GLOBAL_MIGRATION_MARKER))) {
			return "not-needed"
		}

		if (!(await exists(legacy))) {
			// Nothing to copy. The marker keeps a legacy folder created later, by an
			// older version, from taking the place of a folder already in use.
			if (await exists(target)) {
				await writeMarker(target)
			}
			return "not-needed"
		}

		// The user may have linked one folder to the other: they already share the content.
		const source = await fs.realpath(legacy)
		if ((await exists(target)) && (await fs.realpath(target)) === source) {
			await writeMarker(target)
			return "not-needed"
		}

		staging = `${target}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`
		await fs.cp(source, staging, {
			recursive: true,
			preserveTimestamps: true,
			// Relative links keep working as they are, because both folders are siblings.
			// If the old folder is itself a link, its content lives elsewhere: resolve them.
			verbatimSymlinks: source === path.resolve(legacy),
			filter: async (entry) => {
				if (path.dirname(entry) === source && NOT_COPIED.has(path.basename(entry))) {
					return false
				}
				const stats = await fs.lstat(entry)
				return stats.isDirectory() || stats.isFile() || stats.isSymbolicLink()
			},
		})

		if (!(await exists(target))) {
			// The marker travels with the folder, so it appears complete or not at all.
			await writeMarker(staging)
			try {
				await fs.rename(staging, target)
				log(`[config] ${legacy} copied to ${target}. The original folder was not changed.`)
				return "copied"
			} catch (error) {
				// Another window or the CLI may have finished first.
				if (!(await exists(target))) {
					throw error
				}
				if (await exists(path.join(target, GLOBAL_MIGRATION_MARKER))) {
					return "not-needed"
				}
				await fs.rm(path.join(staging, GLOBAL_MIGRATION_MARKER), { force: true })
			}
		}

		await mergeMissing(staging, target)
		await writeMarker(target)
		log(`[config] Missing items of ${legacy} copied to ${target}. The original folder was not changed.`)
		return "copied"
	} catch (error) {
		log(
			`[config] Could not copy ${legacy} to ${target}; the old folder is still in use. ` +
				(error instanceof Error ? error.message : String(error)),
		)
		return "failed"
	} finally {
		if (staging) {
			await fs.rm(staging, { recursive: true, force: true }).catch(() => {})
		}
	}
}
