/**
 * C7.01 (2026-08-16): Autocompletado — configuración del motor.
 *
 * Fuente de verdad de la configuración: `AutocompleteSettings` (globalSettings,
 * persistida en el botón "Guardar" de Configuración). En Fase 0 existía un
 * fallback vía `.env`; en el MVP el `.env` queda solo como último recurso para
 * no romper la activación si nunca se guardó nada.
 */

export const DEFAULT_BASE_URL = "http://localhost:11434/v1"
export const DEFAULT_MODEL_ID = "qwen2.5-coder:1.5b"
const LOCAL_API_KEY = "ollama" // Ollama lo acepta; cualquier valor no vacío

/** Configuración resuelta que el motor consume (siempre completa). */
export interface ResolvedAutocompleteConfig {
	enabled: boolean
	baseUrl: string
	apiKey: string
	modelId: string
	includeRecentMessages: boolean
	recentMessageCount: number
	recentMessageMaxChars: number
}

/**
 * Resuelve la configuración a partir del objeto guardado (que puede ser
 * parcial) + defaults + env fallback.
 */
export function resolveAutocompleteConfig(
	saved: Record<string, unknown> | undefined,
): ResolvedAutocompleteConfig {
	const env = {
		baseUrl: process.env.RENCODE_AUTOCOMPLETE_BASE_URL,
		modelId: process.env.RENCODE_AUTOCOMPLETE_MODEL_ID,
		apiKey: process.env.RENCODE_AUTOCOMPLETE_API_KEY,
	}

	const context = (saved?.context ?? {}) as Record<string, unknown>

	// Se normaliza el slash final una sola vez aquí: la config es la fuente
	// canónica (el engine, el tooltip del status bar, etc. la reutilizan).
	const baseUrl = (
		(typeof saved?.baseUrl === "string" && (saved.baseUrl as string).trim()) ||
		env.baseUrl ||
		DEFAULT_BASE_URL
	).replace(/\/+$/, "")

	return {
		enabled: saved?.enabled === true,
		baseUrl,
		apiKey:
			(typeof saved?.apiKey === "string" && (saved.apiKey as string).trim()) ||
			env.apiKey ||
			LOCAL_API_KEY,
		modelId:
			(typeof saved?.modelId === "string" && (saved.modelId as string).trim()) ||
			env.modelId ||
			DEFAULT_MODEL_ID,
		includeRecentMessages: context.includeRecentMessages === true,
		recentMessageCount:
			typeof context.recentMessageCount === "number" ? context.recentMessageCount : 3,
		recentMessageMaxChars:
			typeof context.recentMessageMaxChars === "number" ? context.recentMessageMaxChars : 800,
	}
}

/**
 * Tokens máximos por sugerencia (continúación corta, no reescritura).
 * C7.02 (2026-08-16): 128 → 64. Con el prompt de continuación, más tokens no
 * dan más útil: solo más repetición/deriva. Ghost text = sugerencia breve.
 */
export const AUTOCOMPLETE_MAX_TOKENS = 64
/**
 * Temperatura baja: completado determinista.
 * C7.02 (2026-08-16): 0.15 → 0.2 (validado en vivo en :8085 con ADA-NANO-1.5B).
 */
export const AUTOCOMPLETE_TEMPERATURE = 0.2
/**
 * C7.02 (2026-08-16): `top_k` para muestreo determinista.
 * El endpoint llama.cpp/Ollama-compatible lo soporta; sin top_k el instruct
 * pequeño repetía texto. 5 = diversión mínima con repetición mínima.
 */
export const AUTOCOMPLETE_TOP_K = 5
/** Timeout del request (ms). Local-first: si tarda más, el ghost text no vale la pena. */
export const AUTOCOMPLETE_TIMEOUT_MS = 3000
/** Debounce tras pausa de typing (ms) — decisión C7.01: 350 ms. */
export const AUTOCOMPLETE_DEBOUNCE_MS = 100
/** Truncados del contexto FIM (caracteres). */
export const AUTOCOMPLETE_MAX_PREFIX_CHARS = 4000
export const AUTOCOMPLETE_MAX_SUFFIX_CHARS = 1500
/** Documentos grandes: sin autocompletado. */
export const AUTOCOMPLETE_MAX_DOC_SIZE = 200_000
/** Línea mínima para completar (evita ruido en líneas vacías/casi vacías). */
export const AUTOCOMPLETE_MIN_LINE_LENGTH = 2
