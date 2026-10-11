/**
 * C7.01 F1 (2026-08-16): Autocompletado — listado de modelos.
 *
 * Obtiene los modelos disponibles en `{baseUrl}/models` (mismo base que el motor
 * de inferencia usa para `{baseUrl}/chat/completions`). Sin dependencias (fetch
 * nativo, patrón C6.01). Tolera los formatos OpenAI-compatible:
 *   - `{ data: [ { id } ] }`            (OpenAI / Ollama /v1)
 *   - `{ models: [ { id | name } ] }`   (llama-server)
 * Devuelve una lista deduplicada y ordenada. `[]` si falla (el webview lo
 * trata como "sin modelos" y permite entrada manual).
 */

/** Timeout generoso para listar modelos (no es sensible al keystroke). */
export const AUTOCOMPLETE_MODELS_TIMEOUT_MS = 5000

export async function getAutocompleteModels(
	baseUrl?: string,
	apiKey?: string,
	modelsUrl?: string,
): Promise<string[]> {
	const normalizedBase = (baseUrl ?? "").trim().replace(/\/+$/, "")
	if (!normalizedBase) {
		return []
	}

	// C12.01 (2026-10-11): permitir un endpoint de listado explícito (ej. Ollama
	// /api/tags) cuando difiere del patrón estándar {baseUrl}/models.
	const endpoint = (modelsUrl ?? "").trim() || `${normalizedBase}/models`
	const controller = new AbortController()
	const timeoutId = setTimeout(() => controller.abort(), AUTOCOMPLETE_MODELS_TIMEOUT_MS)

	try {
		const response = await fetch(endpoint, {
			method: "GET",
			signal: controller.signal,
			headers: {
				// API key: algunos servidores locales no la requieren; se manda por compatibilidad.
				Authorization: `Bearer ${apiKey ?? ""}`,
			},
		})

		if (!response.ok) {
			return []
		}

		const data = (await response.json()) as {
			data?: Array<{ id?: string; name?: string }>
			models?: Array<{ id?: string; name?: string }>
		}

		const rawIds = [
			...(Array.isArray(data.data) ? data.data : []),
			...(Array.isArray(data.models) ? data.models : []),
		]
			.map((m) => (m?.id ?? m?.name ?? "").trim())
			.filter((id) => id.length > 0)

		return [...new Set(rawIds)].sort((a, b) => a.localeCompare(b))
	} catch {
		// Errores esperados (timeout, servidor caído, 4xx/5xx) → sin modelos, no romper la UI.
		return []
	} finally {
		clearTimeout(timeoutId)
	}
}
