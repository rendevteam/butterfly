import type { AutocompleteContext } from "./extractContext"

/**
 * C7.01 F0 / C7.02 (2026-08-16): micro-prompt de autocompletado.
 *
 * C7.02 — versión 2 (validada en vivo contra el endpoint local, ver registro
 * del ciclo). Cambios de mecanismo frente a la v1:
 *
 * 1. **Sin suffix en el prompt.** La v1 mostraba "Code after the cursor" como
 *    referencia; un instruct pequeño (1.5B) la *eco*aba (repetía texto ya
 *    existente) en vez de puentear. El suffix se usa ahora SOLO en el
 *    sanitizer (recorte de solapamiento).
 * 2. **Sin regla `<NO_COMPLETION>`.** La v1 permitía al modelo "rendirse"; con
 *    un instruct débil el opt-out disparaba demasiado y no había sugerencias.
 *    El "no hay nada" se gestiona en UI/sanitizer, no en el prompt.
 * 3. **Instrucciones anti-eco + concisión** explícitas.
 * 4. El muestreo determinista (temp 0.2, top_k 5, max_tokens 64) vive en
 *    `config.ts` y lo aplica el motor.
 */
export function buildCompletionPrompt(ctx: AutocompleteContext, recentMessagesBlock?: string | null): string {
	const truncationNote = ctx.prefixTruncated ? "(el inicio del archivo fue truncado)\n" : ""

	const recentMessages = recentMessagesBlock
		? [recentMessagesBlock, ""]
		: []

	return [
		"You are a code autocompletion engine. Complete the code at the cursor and continue it, concisely.",
		`File: ${ctx.filePath}`,
		`Language: ${ctx.language}`,
		"",
		...recentMessages,
		truncationNote,
		"Code before the cursor:",
		ctx.prefix,
		"<CURSOR>",
		"",
		"Output ONLY the completion from the cursor. Do NOT repeat any code that is already present.",
		"Match indentation and style. No markdown fences, no explanation, no apology.",
		"Be concise: at most a few tokens to a short line.",
	].join("\n")
}

// ─── Sanitize (C7.02: validación de la salida del modelo) ─────────────────────

/**
 * Patrones de "refusal": el instruct a veces responde como chat en vez de
 * completar ("Lo siento…", "I'm sorry…", "As an AI language model…").
 * Esos textos NUNCA son sugerencias válidas.
 */
const REFUSAL_PATTERN =
	/^\s*(lo siento|i'?m sorry|as an (ai )?language model|cannot (help|complete|provide)|i can|no puedo|no tengo|como modelo)/i

/**
 * Longitud mínima (caracteres) de un fragmento para considerarlo "eco" y
 * recortarlo. Evita falsos positivos con tokens cortos ("=8", "if", etc.).
 */
const MIN_ECHO_CHARS = 12

/**
 * C7.02: ANTI-REFLEJO (prompt echo). El instruct (7B) a veces "responde la
 * pregunta" restateando el propio prompt ("You are a code autocompletion
 * engine…", "Code before the cursor…", "**Created Question**…") en vez de
 * completar. Se detecta por marcadores distintivos del prompt: si la
 * completion contiene ≥2, es reflejo → descartar.
 */
const PROMPT_MARKERS = [
	"code autocompletion engine",
	"Code before the cursor",
	"<CURSOR>",
	"No markdown fences",
	"Be concise",
	"**Created Question**",
]

function isPromptEcho(completion: string): boolean {
	let hits = 0
	for (const marker of PROMPT_MARKERS) {
		if (completion.includes(marker)) {
			hits++
		}
	}
	return hits >= 2
}

/**
 * Quito los fences markdown si el modelo los añadió a pesar de las reglas.
 */
function stripFences(text: string): string {
	if (!text.startsWith("```")) {
		return text
	}
	return text.replace(/^```[a-zA-Z0-9_-]*\n?/, "").replace(/\n?```\s*$/, "").trim()
}

/**
 * C7.02: ANTI-ECO (inicio). Un instruct pequeño a veces *re-statea* el
 * contexto (repite el final del prefix o parte del suffix) antes de
 * "continuar". Si el inicio de la completion coincide con texto que ya existe
 * (prefix+suffix), recorto ese tramo.
 */
function trimLeadingEcho(completion: string, existing: string): string {
	let start = 0
	while (start < completion.length && !/[a-zA-Z0-9]/.test(completion[start])) {
		start++
	}

	let end = start
	for (let i = start; i < completion.length; i++) {
		const probe = completion.slice(start, i + 1)
		if (probe.length <= 1) {
			continue
		}
		if (existing.includes(probe)) {
			end = i + 1
		} else {
			break
		}
	}

	return end - start >= MIN_ECHO_CHARS ? completion.slice(end) : completion
}

/**
 * C7.02: ANTI-ECO (final). Si la completion termina re-tipeando el suffix
 * (el texto que ya existe después del cursor), recorto el solapamiento.
 */
function trimTrailingSuffixEcho(completion: string, suffix: string): string {
	if (!suffix) {
		return completion
	}
	for (let k = Math.min(completion.length, suffix.length); k > MIN_ECHO_CHARS; k--) {
		if (completion.endsWith(suffix.slice(0, k))) {
			return completion.slice(0, completion.length - k)
		}
	}
	return completion
}

/**
 * Limpia/valida la respuesta cruda del modelo para que solo quede una
 * continuación pura y no-eco. Devuelve `null` si no hay nada válido
 * (vacío, refusal, eco total) → el servicio simplemente no muestra sugerencia.
 *
 * @param text   Respuesta cruda del motor.
 * @param prefix Texto antes del cursor (para detectar eco).
 * @param suffix Texto después del cursor (para recortar solapamiento).
 */
export function sanitizeCompletion(text: string | undefined, prefix = "", suffix = ""): string | null {
	if (!text) {
		return null
	}

	let completion = text.trim()

	// El modelo dijo explícitamente que no completar (se mantiene por compatibilidad).
	if (completion.toUpperCase() === "<NO_COMPLETION>" || completion === "") {
		return null
	}

	// Fences markdown.
	completion = stripFences(completion)
	if (!completion) {
		return null
	}

	// Refusal: texto de cortesía ≠ sugerencia.
	if (REFUSAL_PATTERN.test(completion)) {
		return null
	}

	// Reflejo del prompt: el modelo restatea sus instrucciones ≠ sugerencia.
	if (isPromptEcho(completion)) {
		return null
	}

	// Anti-eco: recortar el contexto que el modelo re-statea.
	completion = trimLeadingEcho(completion, prefix + "\n" + suffix)
	completion = trimTrailingSuffixEcho(completion, suffix)
	completion = completion.trim()

	return completion || null
}
