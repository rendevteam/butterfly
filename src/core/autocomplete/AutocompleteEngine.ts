/**
 * C7.01 F0 (2026-08-16): Autocompletado — motor de inferencia.
 *
 * Cliente OpenAI-compatible **sin dependencias** (fetch nativo, patrón C6.01).
 * Razón de no reutilizar `buildApiHandler`/`completePrompt`:
 *  - `completePrompt` no expone `temperature` ni `AbortSignal` (necesarios aquí).
 *  - El autocompletado corre continuo: necesita cancelación agresiva por keystroke.
 *
 * En F1 (pestaña de settings) se reevaluará si conviene reutilizar el handler
 * una vez que los campos de configuración estén disponibles.
 */

import {
	AUTOCOMPLETE_MAX_TOKENS,
	AUTOCOMPLETE_TEMPERATURE,
	AUTOCOMPLETE_TIMEOUT_MS,
	AUTOCOMPLETE_TOP_K,
	type ResolvedAutocompleteConfig,
} from "./config"

export interface CompletionRequest {
	prompt: string
	signal: AbortSignal
	config: ResolvedAutocompleteConfig
}

/**
 * Realiza una petición a `{baseUrl}/chat/completions` (no streaming) y devuelve
 * el texto de la única opción. Lanza un Error descriptivo si la petición falla
 * (el servicio lo captura para no romper la UX del editor).
 */
export async function generateCompletion({ prompt, signal, config }: CompletionRequest): Promise<string> {
	const { baseUrl, modelId, apiKey } = config

	// Normalizar URL: el usuario puede escribir la base con o sin `/v1` y con slash final.
	const normalizedBase = baseUrl.replace(/\/+$/, "")
	const endpoint = normalizedBase.includes("/chat/completions") ? normalizedBase : `${normalizedBase}/chat/completions`

	const controller = new AbortController()
	const onExternalAbort = () => controller.abort()
	signal.addEventListener("abort", onExternalAbort, { once: true })

	// Timeout propio además del abort externo (el ghost text no vale la pena si tarda).
	const timeoutId = setTimeout(() => controller.abort(), AUTOCOMPLETE_TIMEOUT_MS)

	try {
		const response = await fetch(endpoint, {
			method: "POST",
			signal: controller.signal,
			headers: {
				"Content-Type": "application/json",
				// API key: algunos servidores locales no la requieren; se manda por compatibilidad.
				Authorization: `Bearer ${apiKey}`,
			},
			body: JSON.stringify({
				model: modelId,
				// stream: false → una sola respuesta JSON, sin SSE (más simple y más rápido para FIM).
				stream: false,
				max_tokens: AUTOCOMPLETE_MAX_TOKENS,
				temperature: AUTOCOMPLETE_TEMPERATURE,
				top_p: 0.9,
				// C7.02: top_k para muestreo determinista (llama.cpp/Ollama lo soportan).
				// Sin top_k el instruct pequeño repetía texto.
				top_k: AUTOCOMPLETE_TOP_K,
				messages: [{ role: "user", content: prompt }],
			}),
		})

		if (!response.ok) {
			const body = await response.text().catch(() => "")
			throw new Error(`HTTP ${response.status} ${response.statusText}: ${body.slice(0, 300)}`)
		}

		const data = (await response.json()) as {
			choices?: Array<{ message?: { content?: string } }>
		}

		return data.choices?.[0]?.message?.content ?? ""
	} finally {
		clearTimeout(timeoutId)
		signal.removeEventListener("abort", onExternalAbort)
	}
}
