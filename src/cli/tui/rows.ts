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
import { currentIdentity } from "./identity"
import { cleanText } from "./text"

/** Discriminador de tipo de fila. */
export type RowKind =
	| "user"
	| "assistant" // prosa del modelo (streaming)
	| "completion" // resultado final (attempt_completion)
	| "reasoning" // razonamiento del modelo
	| "tool" // ask de tool (leer/editar/buscar/ejecutar…)
	| "command" // comando de terminal
	| "commandOutput" // salida del comando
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
	/** C33.01: color del hilo conductor (hex). */
	accent: string
}

/** C33.01: contexto vigente (se lee en cada llamada: el wizard puede cambiarlo). */
export function currentRowContext(): RowContext {
	const id = currentIdentity()
	return { agentName: id.name, agentEmoji: id.emoji, accent: id.accent }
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

/**
 * C33.08 (2026-12-23): pregunta del agente. En streaming `text` es la pregunta
 * sola; al completarse, JSON `{ question, suggest: [{ answer }] }`.
 */
export function parseFollowup(text?: string | null): { question: string; suggestions: string[] } {
	const data = safeParse(text)
	if (typeof data?.question !== "string") return { question: text ?? "", suggestions: [] }
	const suggest: unknown[] = Array.isArray(data.suggest) ? data.suggest : []
	return {
		question: data.question,
		suggestions: suggest
			.map((s: any) => s?.answer)
			.filter((a): a is string => typeof a === "string" && !!a.trim())
			.map(cleanText),
	}
}

/**
 * Convierte un `ClineMessage` en una `Row` (o null si no se muestra).
 * `message` es el shape que emite el motor en el evento `Message`.
 *
 * C33.09 (2026-12-23): todos los `say`/`ask` del motor tienen texto propio (los de
 * la extensión donde existen); nunca se muestra JSON ni nombres internos.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toRow(message: any, ctx: RowContext = currentRowContext()): Row | null {
	const row = message.type === "ask" ? askRow(message) : sayRow(message, ctx)
	return row && { ...row, title: cleanText(row.title), body: row.body ? cleanText(row.body) : undefined }
}

const HISTORY_ROWS = 200

/**
 * C33.10 (2026-12-23): filas de una tarea guardada (`ui_messages.json`). A diferencia del
 * chat en vivo, aquí los mensajes del usuario salen de los propios mensajes.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function historyRows(messages: any[], ctx: RowContext = currentRowContext()): Row[] {
	const rows: Row[] = []
	messages.forEach((m, i) => {
		const fromUser = m?.type === "say" && (m.say === "user_feedback" || (i === 0 && m.say === "text"))
		const row: Row | null = fromUser
			? { key: m.ts, kind: "user", icon: "›", title: cleanText(m.text), color: PALETTE.user }
			: m
				? toRow(m, ctx)
				: null
		if (!row || (row.streaming && !row.title.trim())) return
		if (row.kind === "commandOutput" && rows[rows.length - 1]?.kind === "commandOutput") rows.pop()
		// Dos mensajes pueden compartir ts: la clave debe ser única.
		rows.push({ ...row, key: i, streaming: false, ...(row.streaming ? { status: "cancelled" as const } : {}) })
	})
	const hidden = rows.length - HISTORY_ROWS
	return hidden > 0 ? [note(-1, "·", `… ${hidden} filas anteriores`), ...rows.slice(hidden)] : rows
}

/** Fila informativa de una línea. */
const note = (ts: number, icon: string, title: string, extra: Partial<Row> = {}): Row => ({
	key: ts,
	kind: "system",
	icon,
	title,
	color: PALETTE.slate,
	...extra,
})

const errorRow = (ts: number, title: string, body?: string | null, extra: Partial<Row> = {}): Row => ({
	key: ts,
	kind: "error",
	icon: "⚠️",
	title,
	body: body || undefined,
	bodyLanguage: "text",
	status: "error",
	color: PALETTE.coral,
	...extra,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function askRow({ ts, ask, text, partial, tool }: any): Row | null {
	if (ask === "tool" || tool) return toolRow(tool ?? safeParse(text), !!partial, ts)
	switch (ask) {
		case "command":
			return commandRow(ts, text, partial)
		case "command_output":
			return outputRow(ts, text)
		case "followup":
			return {
				key: ts,
				kind: "followup",
				icon: "❓",
				title: parseFollowup(text).question || "pregunta",
				color: PALETTE.violet,
				streaming: partial,
			}
		case "use_mcp_server": {
			const info = safeParse(text)
			return note(ts, "🔌", `usando ${[info?.serverName, info?.toolName ?? info?.uri].filter(Boolean).join(" · ") || "un servidor MCP"}`, {
				color: PALETTE.cyan,
				streaming: partial,
			})
		}
		case "api_req_failed":
			return apiErrorRow(ts, text)
		case "mistake_limit_reached":
			return errorRow(ts, "El agente tuvo varios errores seguidos. Escribe una indicación para continuar.", text)
		case "auto_approval_max_req_reached":
			return note(ts, "⏸", "Se alcanzó el límite de solicitudes automáticas. Escribe para continuar.", { color: PALETTE.amber })
		// C33.04: tras attempt_completion el motor espera otro mensaje; el input ya queda
		// disponible. `resume_*` lo responde la app al continuar.
		case "completion_result":
		case "resume_task":
		case "resume_completed_task":
			return null
		default:
			return text && !safeParse(text) ? note(ts, "·", text) : null
	}
}

const RETRY_TIMER = /<retry_timer>(\d+)<\/retry_timer>/

/** Mensajes de la extensión (chat:apiRequest.errorMessage). */
const API_ERRORS: Record<string, string> = {
	400: "El proveedor no pudo procesar la solicitud.",
	401: "No se pudo autenticar con el proveedor. Verifica tu clave API.",
	402: "Parece que se te han acabado los fondos o créditos en tu cuenta.",
	403: "No autorizado. El proveedor se negó a completar esta solicitud.",
	429: "Demasiadas solicitudes. El proveedor te está limitando.",
	500: "Error del servidor del proveedor.",
	502: "El servicio se encuentra pausado por el administrador o proveedor.",
	503: "El servicio ha sido reiniciado.",
}

/** `"<código>\n<mensaje>\n<retry_timer>N</retry_timer>"`; código y espera son opcionales. */
function apiErrorRow(ts: number, text?: string | null, partial?: boolean): Row {
	const wait = RETRY_TIMER.exec(text ?? "")?.[1]
	const raw = (text ?? "").replace(RETRY_TIMER, "").trim()
	const code = /^(\d{3})\b/.exec(raw)?.[1]
	const detail = code ? raw.slice(3).trim() : raw
	const title = code ? `Error ${code}: ${API_ERRORS[code] ?? "la solicitud de API ha fallado."}` : "La solicitud de API ha fallado"
	const body = [detail, wait && `Reintentando en ${wait} s…`].filter(Boolean).join("\n")
	return errorRow(ts, title, body, { streaming: partial })
}

function commandRow(ts: number, text: string | undefined, partial?: boolean): Row {
	const command = (text ?? "").trim()
	const long = command.includes("\n") || command.length > 80
	return {
		key: ts,
		kind: "command",
		icon: "💻",
		title: long ? "ejecutando" : `ejecutando ${command}`,
		body: long ? command : undefined,
		bodyLanguage: "code",
		status: "running",
		color: PALETTE.cyan,
		streaming: partial,
	}
}

function outputRow(ts: number, text?: string | null): Row | null {
	if (!text?.trim()) return null
	return {
		key: ts,
		kind: "commandOutput",
		icon: "↳",
		title: "salida del comando",
		body: text,
		bodyLanguage: "text",
		color: PALETTE.slate,
	}
}

/** Lista de tareas: array `{ content, status }` o texto en checklist. */
function todoBody(todos: unknown): string | undefined {
	if (typeof todos === "string") return todos
	if (!Array.isArray(todos)) return undefined
	return todos
		.map((t) => `${t?.status === "completed" ? "☑" : t?.status === "in_progress" ? "◐" : "☐"} ${t?.content ?? ""}`)
		.join("\n")
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sayRow(message: any, ctx: RowContext): Row | null {
	const { ts, say, text, partial } = message
	switch (say) {
		case "text":
			return {
				key: ts,
				kind: "assistant",
				icon: ctx.agentEmoji,
				title: text ?? "",
				bodyLanguage: "text",
				color: PALETTE.user,
				streaming: partial,
			}
		case "completion_result":
			return {
				key: ts,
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
				key: ts,
				kind: "reasoning",
				icon: "💭",
				title: text ?? "",
				bodyLanguage: "text",
				color: PALETTE.slate,
				streaming: partial,
			}
		case "command":
			return commandRow(ts, text, partial)
		case "command_output":
			return outputRow(ts, text)
		case "tool":
			return toolRow(safeParse(text), !!partial, ts)

		// ── API ──────────────────────────────────────────────────────────────
		// La petición en curso ya la indica "Pensando..."; solo se muestra si falla.
		case "api_req_started": {
			const info = safeParse(text)
			return info?.cancelReason === "streaming_failed"
				? errorRow(ts, "La respuesta de API ha fallado", info.streamingFailedMessage)
				: null
		}
		case "api_req_retry_delayed":
			return apiErrorRow(ts, text, partial)
		case "api_req_rate_limit_wait": {
			const seconds = safeParse(text)?.seconds
			return note(ts, "⏳", seconds ? `Limitación de tasa: esperando ${seconds} s` : "Limitación de tasa", { streaming: partial })
		}

		// ── Errores ──────────────────────────────────────────────────────────
		case "error":
			if (text === "MODEL_NO_TOOLS_USED") {
				return errorRow(ts, "Respuesta del modelo incompleta", "El modelo no utilizó ninguna herramienta en su respuesta.")
			}
			if (text === "MODEL_NO_ASSISTANT_MESSAGES") {
				return errorRow(ts, "Respuesta del modelo incompleta", "El modelo no proporcionó ningún contenido de respuesta.")
			}
			return errorRow(ts, text || "error")
		case "mistake_limit_reached":
			return errorRow(ts, text || "error")
		case "diff_error":
			return errorRow(ts, "Edición fallida", text)
		case "rooignore_error":
			return errorRow(ts, `Archivo bloqueado por las reglas de exclusión: ${text ?? ""}`)
		case "condense_context_error":
			return errorRow(ts, "Error al condensar el contexto", text)
		case "shell_integration_warning":
			return note(ts, "⚠️", "La integración con la terminal no está disponible", { color: PALETTE.amber })
		case "too_many_tools_warning": {
			const info = safeParse(text)
			return note(ts, "⚠️", `Hay demasiadas herramientas MCP activas${info?.toolCount ? ` (${info.toolCount})` : ""}; el agente puede rendir peor.`, {
				color: PALETTE.amber,
			})
		}

		// ── Contexto ─────────────────────────────────────────────────────────
		case "context_status": {
			const info = safeParse(text)
			const title =
				info?.level === "init"
					? "Se ha informado la ventana de contexto total al agente."
					: info?.level === "mid"
						? "Se ha utilizado la mitad de la ventana de contexto disponible."
						: info?.level === "high"
							? `Ventana de contexto utilizada: ${info.percent}%`
							: ""
			return title ? note(ts, "◈", title) : null
		}
		case "condense_context": {
			const c = message.contextCondense
			const detail = c?.newContextTokens ? `: ${c.prevContextTokens} → ${c.newContextTokens} tokens` : ""
			return note(ts, "🗜", partial ? "Condensando contexto…" : `Contexto condensado${detail}`, { streaming: partial })
		}
		case "sliding_window_truncation": {
			if (!message.contextTruncation && text) return note(ts, "✂️", text)
			const n = message.contextTruncation?.messagesRemoved
			return note(ts, "✂️", `Contexto truncado${n ? `: ${plural(n, "mensaje eliminado", "mensajes eliminados")}` : ""}`)
		}

		// ── Resultados estructurados ─────────────────────────────────────────
		case "todo":
		case "user_edit_todos": {
			const data = safeParse(text)
			return {
				key: ts,
				kind: "todo",
				icon: "📋",
				title: say === "todo" ? "tareas" : "Se actualizó la lista de tareas",
				body: todoBody(data?.todos ?? data ?? text),
				bodyLanguage: "text",
				color: PALETTE.cyan,
			}
		}
		case "search_web_result": {
			const results: any[] = safeParse(text)?.results ?? []
			return note(ts, "🌐", plural(results.length, "resultado encontrado", "resultados encontrados"), {
				body: results.map((r) => `${r?.title ?? ""} (${r?.domain ?? ""})`).join("\n"),
				color: PALETTE.cyan,
			})
		}
		case "codebase_search_result": {
			const data = safeParse(text)
			const results: any[] = data?.content?.results ?? data?.results ?? []
			return note(ts, "🔎", results.length === 1 ? "Se encontró 1 resultado" : `Se encontraron ${results.length} resultados`, {
				body: results.map((r) => `${r?.filePath ?? ""}${r?.startLine ? `:${r.startLine}` : ""}`).join("\n"),
				color: PALETTE.cyan,
			})
		}
		case "user_feedback_diff": {
			const data = safeParse(text)
			return note(ts, "✏️", `Modificaste ${data?.path ?? "un archivo"}`, { body: data?.diff, bodyLanguage: "diff" })
		}
		case "assistance_request":
			return note(ts, "👥", `Delegado a asistente en paralelo: ${short(safeParse(text)?.task)}`, { color: PALETTE.violet })
		case "assistance_result": {
			const info = safeParse(text)
			const failed = info?.status === "error" || info?.status === "failed"
			return note(ts, "👥", failed ? "La asistencia en paralelo terminó con un error" : "Asistencia en paralelo resuelta", {
				body: info?.result || info?.error,
				color: failed ? PALETTE.coral : PALETTE.violet,
			})
		}
		case "assistance_approval":
			return note(ts, "👥", `La tarea de asistencia requiere aprobación: ${short(safeParse(text)?.task)}`, { color: PALETTE.amber })
		case "build_summary": {
			const info = safeParse(text)
			return note(ts, "📝", `Resumen dinámico actualizado${info?.count ? ` (+${info.count})` : ""}`, { body: info?.path })
		}
		case "agent_evolve": {
			const info = safeParse(text)
			return note(ts, "🧬", `Propuesta de mejora del system prompt: ${info?.title ?? ""}`, {
				body: [info?.instruction, info?.rationale && `Motivo: ${info.rationale}`].filter(Boolean).join("\n"),
				color: PALETTE.violet,
			})
		}
		case "subtask_result":
			return note(ts, "↳", "Subtarea completada", { body: text })
		case "image":
			return note(ts, "🖼", `Imagen generada${safeParse(text)?.imagePath ? `: ${safeParse(text).imagePath}` : ""}`)
		case "mcp_server_request_started":
			return note(ts, "🔌", "Consultando al servidor MCP…")
		case "mcp_server_response":
			return note(ts, "🔌", "Respuesta del servidor MCP", { body: text })

		// El mensaje del usuario ya se muestra como fila "›"; el resto es interno.
		case "user_feedback":
		case "api_req_finished":
		case "api_req_retried":
		case "api_req_deleted":
		case "checkpoint_saved":
			return null

		// Un tipo nuevo del motor: su texto si es legible, nunca el JSON.
		default:
			return text && typeof safeParse(text) !== "object" ? note(ts, "·", short(text, 200)) : null
	}
}

/**
 * Fila para un `ask` de tool. Mapea el tipo de tool (idéntico al de ChatRow)
 * a icono + título legible. `ts` es el del mensaje: el JSON de la tool no lo trae
 * (C33.07: con clave 0 cada tool reemplazaba a la anterior).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toolRow(tool: any, partial: boolean, ts: number): Row | null {
	if (!tool?.tool) return null
	const batch: Array<{ path: string; lineSnippet?: string }> | undefined = tool.batchFiles ?? tool.batchDiffs ?? tool.batchDirs
	const files = batch?.map((f) => `${f.path}${f.lineSnippet ? ` (${f.lineSnippet})` : ""}`).join("\n")
	const target = batch ? plural(batch.length, "elemento", "elementos") : (tool.path ?? "")
	const where = tool.path && tool.path !== "." ? ` en ${tool.path}` : ""

	const edit: [string, string] = ["✏️", `editando ${target}`]
	const list: [string, string] = ["📂", `listando ${target || "."}`]
	const skill: [string, string] = ["⚡", `usando la skill ${tool.skill ?? ""}`]
	const labels: Record<string, [icon: string, title: string]> = {
		readFile: ["📖", `leyendo ${target}`],
		editedExistingFile: edit,
		appliedDiff: edit,
		newFileCreated: ["📝", `creando ${target}`],
		codebaseSearch: ["🔎", `buscando ${tool.query ?? ""}${where}`],
		searchFiles: ["🔎", `buscando ${tool.regex ?? ""}${where}${tool.filePattern ? ` (${tool.filePattern})` : ""}`],
		listFilesTopLevel: list,
		listFilesRecursive: list,
		searchWeb: ["🌐", `buscando «${tool.query ?? ""}» en la web`],
		fetchUrl: ["🔗", `abriendo ${tool.url ?? ""}`],
		readCommandOutput: ["↳", "leyendo la salida de un comando"],
		switchMode: ["🧭", `cambiando al modo ${tool.mode ?? ""}`],
		newTask: ["↳", `creando una subtarea${tool.mode ? ` en modo ${tool.mode}` : ""}`],
		finishTask: ["✅", "finalizando la subtarea"],
		generateImage: ["🖼", `generando una imagen${tool.path ? `: ${tool.path}` : ""}`],
		imageGenerated: ["🖼", `imagen generada${tool.path ? `: ${tool.path}` : ""}`],
		runSlashCommand: ["⚡", `ejecutando /${tool.command ?? ""}${tool.args ? ` ${short(tool.args)}` : ""}`],
		skill,
		updateTodoList: ["📋", "actualizando tareas"],
	}

	const [icon, title] = labels[tool.tool] ?? ["🔧", "usando una herramienta"]
	const isWrite = ["editedExistingFile", "appliedDiff", "newFileCreated"].includes(tool.tool)
	const body =
		files ??
		(tool.tool === "updateTodoList"
			? todoBody(tool.todos)
			: // Al leer, `content` es la ruta absoluta (ya está en el título); en skills, el archivo entero.
				["readFile", "skill", "generateImage", "imageGenerated", "readCommandOutput"].includes(tool.tool)
				? undefined
				: (tool.content || tool.diff))

	return {
		key: ts,
		kind: "tool",
		icon,
		title,
		body: typeof body === "string" ? body : undefined,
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
