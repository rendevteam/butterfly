// C20.01 (2026-10-27): build_summary — "Resumen Dinámico".
// Append-only writer of a per-session markdown "continuity artifact". The model
// calls it when a relevant event happens; we stamp [HH:MM:SS] and append. No LLM
// call, no read of the artifact. The artifact (under ~/.butterfly/summaries/ by
// default) is what a future session reads to re-anchor the task.
import * as os from "os"
import * as path from "path"
import { promises as fs } from "fs"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { getGlobalRooDirectory } from "../../services/roo-config"

interface BuildSummaryParams {
	entries: string[]
	name?: string | null
}

/**
 * C20.01: per-session artifact path, fixed once and reused for the lifetime of
 * the extension host. Keyed by taskId so every build_summary call in a session
 * appends to the SAME file (append-only continuity). Bounded by the number of
 * tasks in a session.
 */
const summaryPathByTask = new Map<string, string>()

/**
 * C20.01: returns the resolved artifact path for a task, if it has been built
 * in this host session (used by the "open summary" UI affordance).
 */
export function getCachedSummaryPath(taskId: string): string | undefined {
	return summaryPathByTask.get(taskId)
}

const MAX_ENTRY_CHARS = 240

/**
 * Normalizes an arbitrary string into a safe filesystem slug.
 */
function slugify(input: string): string {
	return (
		input
			.toLowerCase()
			.normalize("NFKD")
			.replace(/[\u0300-\u036f]/g, "") // strip diacritics
			.replace(/[^a-z0-9]+/g, "-") // non-alphanum → dash
			.replace(/^-+|-+$/g, "") // trim dashes
			.slice(0, 80) || "session"
	)
}

/**
 * Derives a slug from the first user message of the task (the "title" of the
 * session). Falls back to the taskId.
 */
function deriveSlugFromTask(task: Task, taskId: string): string {
	try {
		const msgs = task.clineMessages ?? []
		// ClineMessage has type: "ask"|"say" and say?: "user_feedback"
		const firstUser = msgs.find((m) => m.say === "user_feedback" && m.text)
		const title = firstUser?.text ?? ""
		if (title.trim()) {
			return slugify(title)
		}
	} catch {
		// fall through to taskId
	}
	return slugify(taskId)
}

/**
 * Resolves (and caches) the artifact path for a task.
 */
async function resolveSummaryPath(task: Task, taskId: string, name: string | null | undefined, baseDir?: string | null): Promise<string> {
	const cached = summaryPathByTask.get(taskId)
	if (cached) {
		return cached
	}

	const dir = baseDir?.trim() ? path.resolve(baseDir) : path.join(getGlobalRooDirectory(), "summaries")
	const slug = name?.trim() ? slugify(name) : deriveSlugFromTask(task, taskId)
	const filePath = path.join(dir, `${slug}.md`)

	await fs.mkdir(dir, { recursive: true })
	summaryPathByTask.set(taskId, filePath)
	return filePath
}

function timestamp(): string {
	const d = new Date()
	const hh = d.getHours().toString().padStart(2, "0")
	const mm = d.getMinutes().toString().padStart(2, "0")
	const ss = d.getSeconds().toString().padStart(2, "0")
	return `[${hh}:${mm}:${ss}]`
}

function nowStamp(): string {
	const d = new Date()
	const pad = (n: number) => n.toString().padStart(2, "0")
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export class BuildSummaryTool extends BaseTool<"build_summary"> {
	readonly name = "build_summary" as const

	async execute(params: BuildSummaryParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { handleError, pushToolResult } = callbacks

		try {
			let entries = (params.entries ?? [])
				.map((e) => String(e ?? "").trim())
				.filter(Boolean)

			if (entries.length === 0) {
				pushToolResult(formatResponse.toolError("entries is empty. Pass at least one non-empty event line."))
				return
			}

			// Truncate overly long entries (keep the artifact tight).
			entries = entries.map((e) => (e.length > MAX_ENTRY_CHARS ? e.slice(0, MAX_ENTRY_CHARS - 1) + "…" : e))

			const taskId = task.taskId
			const provider = task.providerRef.deref()
			const state = provider ? await provider.getState() : undefined
			const baseDir = state?.buildSummary?.baseDir ?? null

			const filePath = await resolveSummaryPath(task, taskId, params.name, baseDir)

			// Create the header once (append-only thereafter; never clobber).
			let created = false
			try {
				await fs.access(filePath)
			} catch {
				const title = params.name?.trim() || deriveSlugFromTask(task, taskId)
				const header = `# Resumen dinámico — ${title}\n> Sesión: ${taskId} · Creado: ${nowStamp()}\n> Continuidad: leer este archivo al arrancar una sesión nueva sobre esta tarea.\n\n## Registro\n`
				await fs.writeFile(filePath, header, { encoding: "utf8", flag: "wx" })
				created = true
			}

			// Append the stamped entries (append-only).
			const lines = entries.map((e) => `${timestamp()} — ${e}`).join("\n") + "\n"
			await fs.appendFile(filePath, lines, { encoding: "utf8" })

			// C20.01: visual chip in the chat (UI channel, 0 tokens).
			await task.say(
				"build_summary",
				JSON.stringify({ path: filePath, count: entries.length, created, taskId }),
			).catch(() => {})

			pushToolResult(
				formatResponse.toolResult(
					`Summary updated: ${filePath} (+${entries.length}${created ? ", created" : ""}).`,
				),
			)
		} catch (error) {
			await handleError("building dynamic summary", error as Error)
		}
	}
}

export const buildSummaryTool = new BuildSummaryTool()
