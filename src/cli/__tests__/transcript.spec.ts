// C33.07 (2026-12-23): filas del transcript y límites del bloque vivo.

import { clineAsks, clineSays } from "@ren-code/types"

import { liveTextLines, showStatusBar, tailLines } from "../tui/live-window"
import { parseFollowup, toRow } from "../tui/rows"

const ctx = { agentName: "Ada", agentEmoji: "🤖", accent: "#2fe0b5" }

describe("filas", () => {
	it("cada tool conserva su propia fila (clave = ts del mensaje)", () => {
		const row = (ts: number) =>
			toRow({ ts, type: "ask", ask: "tool", text: JSON.stringify({ tool: "readFile", path: "a.ts" }) }, ctx)
		expect(row(10)!.key).toBe(10)
		expect(row(11)!.key).toBe(11)
	})

	it("no repite el mensaje del usuario ni muestra JSON del contexto", () => {
		expect(toRow({ ts: 1, type: "say", say: "user_feedback", text: "hola" }, ctx)).toBeNull()
		const status = (level: string) =>
			toRow({ ts: 1, type: "say", say: "context_status", text: JSON.stringify({ level, percent: 82 }) }, ctx)
		expect(status("init")!.title).not.toContain("{")
		expect(status("high")!.title).toContain("82%")
	})
})

describe("preguntas del agente", () => {
	const text = JSON.stringify({ question: "¿Qué busco?", suggest: [{ answer: "Noticias" }, { answer: " " }, {}, { answer: "Docs" }] })

	it("muestra la pregunta, no el JSON, y separa las sugerencias", () => {
		expect(toRow({ ts: 1, type: "ask", ask: "followup", text }, ctx)!.title).toBe("¿Qué busco?")
		expect(parseFollowup(text).suggestions).toEqual(["Noticias", "Docs"])
	})

	it("acepta la pregunta parcial (texto plano)", () => {
		expect(parseFollowup("¿Qué bus")).toEqual({ question: "¿Qué bus", suggestions: [] })
	})
})

describe("bloque vivo", () => {
	it("no toca los textos que caben", () => {
		expect(tailLines("hola mundo", 40, 5)).toBe("hola mundo")
	})

	it("muestra solo el final, sin pasar del alto ni del ancho", () => {
		const text = Array.from({ length: 300 }, (_, i) => `palabra${i}`).join(" ")
		const lines = tailLines(text, 40, 5).split("\n")
		expect(lines).toHaveLength(5)
		expect(lines[0]).toBe("…")
		expect(lines[4]).toContain("palabra299")
		for (const l of lines) expect(l.length).toBeLessThanOrEqual(40)
	})

	it("parte palabras largas y cuenta emoji como 2 columnas", () => {
		expect(tailLines("x".repeat(100), 20, 3).split("\n")).toHaveLength(3)
		expect(tailLines("🚀".repeat(30), 20, 2).split("\n").at(-1)).toBe("🚀".repeat(10))
	})

	it("siempre deja al menos una línea y oculta la barra en paneles bajos", () => {
		expect(liveTextLines(6)).toBe(1)
		expect(showStatusBar(10)).toBe(false)
		expect(showStatusBar(24)).toBe(true)
	})
})

// C33.09 (2026-12-23)
describe("mensajes del motor", () => {
	const say = (say: string, data: unknown, extra = {}) =>
		toRow({ ts: 1, type: "say", say, text: typeof data === "string" ? data : JSON.stringify(data), ...extra }, ctx)
	const tool = (data: object) => toRow({ ts: 1, type: "ask", ask: "tool", text: JSON.stringify(data) }, ctx)!

	it("ningún tipo muestra JSON ni su nombre interno", () => {
		const payload = { task: "x", query: "q", results: [], title: "t", path: "p", count: 1, todos: [], status: "completed" }
		for (const kind of [...clineSays, "tipo_nuevo"]) {
			const row = say(kind, payload)
			// Prosa y salida de comandos: el texto es del modelo o del comando, tal cual.
			if (!row || ["text", "reasoning", "completion_result", "command", "command_output", "error", "mistake_limit_reached"].includes(kind)) continue
			if (["diff_error", "rooignore_error", "condense_context_error", "sliding_window_truncation", "subtask_result", "mcp_server_response", "api_req_retry_delayed"].includes(kind)) continue
			expect(row.title + (row.body ?? ""), kind).not.toMatch(/[{}]|[a-z]_[a-z]/)
		}
		for (const ask of clineAsks) {
			const row = toRow({ ts: 1, type: "ask", ask }, ctx)
			expect(row?.title ?? "", ask).not.toMatch(/ask:|[a-z]_[a-z]/)
		}
	})

	it("herramientas: título completo, también en lote", () => {
		expect(tool({ tool: "searchFiles", regex: "foo", path: "src" }).title).toBe("buscando foo en src")
		expect(tool({ tool: "readFile", batchFiles: [{ path: "a" }, { path: "b" }] })).toMatchObject({ title: "leyendo 2 elementos", body: "a\nb" })
		expect(tool({ tool: "appliedDiff", path: "a.ts", diff: "-a\n+b" })).toMatchObject({ title: "editando a.ts", bodyLanguage: "diff" })
	})

	it("errores de API: código, motivo y cuenta atrás", () => {
		const row = say("api_req_retry_delayed", "500\nmodelo no cargado\n<retry_timer>5</retry_timer>", { partial: true })!
		expect(row.title).toContain("Error 500")
		expect(row.body).toBe("modelo no cargado\nReintentando en 5 s…")
	})

	it("los comandos no se repiten y la salida llega sin códigos de terminal", () => {
		expect(toRow({ ts: 1, type: "ask", ask: "command", text: "ls" }, ctx)!.body).toBeUndefined()
		expect(toRow({ ts: 1, type: "ask", ask: "command_output", text: "" }, ctx)).toBeNull()
		expect(say("command_output", "\x1b[32mok\x1b[0m\tx")!.body).toBe("ok    x")
	})
})
