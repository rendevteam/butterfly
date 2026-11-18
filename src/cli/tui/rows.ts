/**
 * rows.ts — modelo de fila de la TUI (C14)
 *
 * Porta al terminal la lógica de mapeo de `ChatRow.tsx` (webview): cada
 * `ClineMessage` del motor (type `say`/`ask` + su `say`/`ask` específico) se
 * convierte en una *fila* normalizada que el renderer de ink pinta.
 *
 * Esta es la "lógica de chatrow" sobre la actividad del agente: icono + título
 * + (opcional) cuerpo + estado. El usuario ve en tiempo real lo que hace Ren.
 */

import { PALETTE, type Color } from "./theme"
import { getConfig } from "../config"

/** Discriminador de tipo de fila. */
export type RowKind =
	| "user"
	| "assistant" // prosa del modelo (streaming)
	| "completion" // resultado final (attempt_completion)
	| "reasoning" // razonamiento del modelo
	| "tool" // ask de tool (leer/editar/buscar/ejecutar…)
	| "command" // comando de terminal
	| "commandOutput" // salida del comando
	| "apiRequest" // petición a la API (estado: streaming/done/error)
	| "todo" // lista de tareas
	| "followup" // pregunta del agente
	| "error"
	| "system" // info/aviso del CLI

export type RowStatus = "running" | "done" | "error" | "cancelled"

export interface Row {
	key: number // ts del mensaje (id estable)
	kind: RowKind
	icon: string
	title: string
	body?: string
	bodyLanguage?: "text" | "code" | "diff"
	status?: RowStatus
	color: Color
	/** true si esta fila es de streaming en curso (parcial). */
	streaming?: boolean
}

/** Contexto para derivar la fila (estado de la conversación). */
export interface RowContext {
	agentName: string
	agentEmoji: string
}

/** Parsea JSON seguro (los mensajes de tool/api vienen como JSON string). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function safeParse(text?: string | null): any {
	if (!text) return undefined
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

const defaultCtx: RowContext = { agentName: getConfig().agent.name, agentEmoji: getConfig().agent.icon }

/**
 * Convierte un `ClineMessage` en una `Row` (o null si no se muestra).
 * `message` es el shape que emite el motor en el evento `Message`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toRow(message: any, ctx: RowContext = defaultCtx): Row | null {
	const { type, say, ask, text, partial, tool } = message

	// ── type === "ask" (intención del agente: tool, command, followup, …) ──────
	if (type === "ask") {
		if (ask === "tool" || tool) {
			return toolRow(tool ?? safeParse(text), partial, ctx)
		}
		if (ask === "command" || ask === "command_output") {
			return {
				key: message.ts,
				kind: "command",
				icon: "💻",
				title: `ejecutando ${short(text)}`,
				body: text,
				bodyLanguage: "code",
				status: "running",
				color: PALETTE.cyan,
				streaming: partial,
			}
		}
		if (ask === "followup") {
			return {
				key: message.ts,
				kind: "followup",
				icon: "❓",
				title: short(text) || "pregunta",
				color: PALETTE.violet,
			}
		}
		// Cualquier otro ask (use_mcp_server, etc.) → fila genérica.
		return {
			key: message.ts,
			kind: "system",
			icon: "·",
			title: `ask: ${ask}`,
			color: PALETTE.slate,
		}
	}

	// ── type === "say" ─────────────────────────────────────────────────────────
	switch (say) {
		case "text":
			return {
				key: message.ts,
				kind: "assistant",
				icon: ctx.agentEmoji,
				title: text ?? "",
				bodyLanguage: "text",
				color: PALETTE.user,
				streaming: partial,
			}

		case "completion_result":
			return {
				key: message.ts,
				kind: "completion",
				icon: "✅",
				title: text ?? "completado",
				bodyLanguage: "text",
				status: "done",
				color: PALETTE.mint,
				streaming: partial,
			}

		case "reasoning":
			return {
				key: message.ts,
				kind: "reasoning",
				icon: "💭",
				title: text ?? "",
				bodyLanguage: "text",
				color: PALETTE.slate,
				streaming: partial,
			}

		case "command":
			return {
				key: message.ts,
				kind: "command",
				icon: "💻",
				title: `ejecutando ${short(text)}`,
				body: text,
				bodyLanguage: "code",
				status: "running",
				color: PALETTE.cyan,
				streaming: partial,
			}

		case "command_output":
			return {
				key: message.ts,
				kind: "commandOutput",
				icon: "↳",
				title: (text ?? "").slice(0, 200),
				body: text,
				bodyLanguage: "text",
				color: PALETTE.slate,
			}

		case "api_req_started": {
			const info = safeParse(text)
			const cancelled = info?.cancelReason
			return {
				key: message.ts,
				kind: "apiRequest",
				icon: info?.cost != null ? "●" : "◐",
				title: "API",
				status: cancelled ? "cancelled" : "running",
				color: cancelled ? PALETTE.coral : PALETTE.slate,
			}
		}

		case "error":
		case "mistake_limit_reached":
			return {
				key: message.ts,
				kind: "error",
				icon: "⚠️",
				title: text ?? "error",
				status: "error",
				color: PALETTE.coral,
			}

		case "todo":
			return {
				key: message.ts,
				kind: "todo",
				icon: "📋",
				title: "tareas",
				body: text,
				bodyLanguage: "text",
				color: PALETTE.cyan,
			}

		// Estados de la API que se muestran como fila transitoria (ya cubierto
		// por el spinner de "API"): se omiten para no ensuciar el transcript.
		case "api_req_rate_limit_wait":
		case "api_req_retry_delayed":
			return null

		// El resto de `say` (diagnostics, fileOperations puros, …) → fila suave.
		default:
			if (!text) return null
			return {
				key: message.ts,
				kind: "system",
				icon: "·",
				title: `${say}: ${short(text)}`,
				color: PALETTE.slate,
			}
	}
}

/**
 * Fila para un `ask` de tool. Mapea el tipo de tool (idéntico al de ChatRow)
 * a icono + título legible.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toolRow(tool: any, partial: boolean, ctx: RowContext): Row {
	const ts = tool?.ts ?? 0
	const name: string = tool?.tool ?? "tool"
	const path: string | undefined = tool?.path
	const query: string | undefined = tool?.query

	const labels: Record<string, { icon: string; title: string }> = {
		readFile: { icon: "📖", title: `leyendo ${path ?? ""}` },
		read_file: { icon: "📖", title: `leyendo ${path ?? ""}` },
		applyDiff: { icon: "✏️", title: `editando ${path ?? ""}` },
		apply_diff: { icon: "✏️", title: `editando ${path ?? ""}` },
		editedExistingFile: { icon: "✏️", title: `editando ${path ?? ""}` },
		edited_existing_file: { icon: "✏️", title: `editando ${path ?? ""}` },
		newFileCreated: { icon: "📝", title: `creando ${path ?? ""}` },
		new_file_created: { icon: "📝", title: `creando ${path ?? ""}` },
		writeToFile: { icon: "📝", title: `escribiendo ${path ?? ""}` },
		write_to_file: { icon: "📝", title: `escribiendo ${path ?? ""}` },
		codebaseSearch: { icon: "🔎", title: `buscando ${query ?? ""}${path ? ` en ${path}` : ""}` },
		codebase_search: { icon: "🔎", title: `buscando ${query ?? ""}` },
		searchFiles: { icon: "🔎", title: `buscando en archivos ${query ?? ""}` },
		search_files: { icon: "🔎", title: `buscando en archivos ${query ?? ""}` },
		listFilesTopLevel: { icon: "📂", title: `listando ${path ?? "."}` },
		listFilesRecursive: { icon: "📂", title: `listando ${path ?? "."}` },
		list_files: { icon: "📂", title: `listando ${path ?? "."}` },
		searchWeb: { icon: "🌐", title: `web: ${query ?? ""}` },
		search_web: { icon: "🌐", title: `web: ${query ?? ""}` },
		fetchUrl: { icon: "🔗", title: `fetch ${tool?.url ?? ""}` },
		fetch_url: { icon: "🔗", title: `fetch ${tool?.url ?? ""}` },
		updateTodoList: { icon: "📋", title: "actualizando tareas" },
		update_todo_list: { icon: "📋", title: "actualizando tareas" },
		askFollowupQuestion: { icon: "❓", title: `pregunta: ${short(tool?.question)}` },
		finishTask: { icon: "✅", title: "finalizando" },
		finish_task: { icon: "✅", title: "finalizando" },
		attemptCompletion: { icon: "✅", title: "finalizando" },
		plan: { icon: "🧭", title: "planificando" },
	}

	const base = labels[name] ?? { icon: "🔧", title: name }
	const isWrite = /edit|write|create|newFile|applyDiff/i.test(name)

	return {
		key: ts,
		kind: "tool",
		icon: base.icon,
		title: base.title,
		body: tool?.content ?? tool?.diff,
		bodyLanguage: isWrite ? "diff" : "code",
		status: partial ? "running" : "done",
		color: isWrite ? PALETTE.amber : PALETTE.cyan,
		streaming: partial,
	}
}

/** Recorta texto para el título (una línea, ancho razonable). */
function short(s?: string | null, max = 80): string {
	if (!s) return ""
	const one = s.replace(/\s+/g, " ").trim()
	return one.length > max ? one.slice(0, max - 1) + "…" : one
}
