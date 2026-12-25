/**
 * providers.ts — Catálogo de proveedores del wizard del CLI (C33.02, 2026-12-23)
 *
 * Primera versión (decisión del usuario): proveedores locales + con API key.
 * Fuera: los que necesitan VS Code u OAuth en navegador (vscode-lm,
 * openai-codex, zoo-gateway) y los de credenciales cloud (bedrock, vertex).
 *
 * Cada proveedor declara sus campos (mismas keys de ProviderSettings que usa
 * la extensión), cómo listar modelos y cómo probar la conexión. La prueba
 * tiene timeout: un endpoint caído se detecta aquí, no colgando el chat.
 */

import {
	type ProviderSettings,
	anthropicModels,
	anthropicDefaultModelId,
	openAiNativeModels,
	openAiNativeDefaultModelId,
	geminiModels,
	geminiDefaultModelId,
	deepSeekModels,
	deepSeekDefaultModelId,
	mistralModels,
	mistralDefaultModelId,
	xaiModels,
	xaiDefaultModelId,
	openRouterDefaultModelId,
} from "@ren-code/types"

export type FieldKind = "url" | "secret" | "text"

export interface ProviderField {
	key: string
	label: string
	kind: FieldKind
	default?: string
	optional?: boolean
}

export interface ProviderDef {
	id: string
	label: string
	/** Campos que se piden antes del modelo. */
	fields: ProviderField[]
	/** Key de ProviderSettings donde se guarda el modelo. */
	modelKey: string
	defaultModel?: string
	/** Lista de modelos (estática o consultando el endpoint). */
	listModels: (v: Record<string, string>) => Promise<string[]>
}

const TIMEOUT_MS = 8000

async function getJson(url: string, headers: Record<string, string> = {}): Promise<any> {
	const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
	if (!res.ok) {
		const hint = res.status === 401 || res.status === 403 ? " (API key inválida o sin permisos)" : ""
		throw new Error(`HTTP ${res.status}${hint}`)
	}
	return res.json()
}

const trim = (u: string) => u.replace(/\/+$/, "")
/** `/models` de un endpoint OpenAI-compatible (acepta base con o sin /v1). */
const openAiModelsUrl = (base: string) => (/\/v\d+$/.test(trim(base)) ? `${trim(base)}/models` : `${trim(base)}/v1/models`)
const bearer = (key?: string): Record<string, string> => (key ? { Authorization: `Bearer ${key}` } : {})
const ids = (data: any): string[] => (Array.isArray(data?.data) ? data.data.map((m: any) => String(m.id)) : [])

/** Proveedor con lista estática del motor; la API key se valida contra `checkUrl`. */
function staticProvider(
	id: string,
	label: string,
	keyField: string,
	models: Record<string, unknown>,
	defaultModel: string,
	check: (key: string) => Promise<unknown>,
): ProviderDef {
	return {
		id,
		label,
		fields: [{ key: keyField, label: "API key", kind: "secret" }],
		modelKey: "apiModelId",
		defaultModel,
		listModels: async (v) => {
			await check(v[keyField])
			return Object.keys(models)
		},
	}
}

const PROVIDER_LIST: ProviderDef[] = [
	{
		id: "openai",
		label: "OpenAI Compatible",
		fields: [
			{ key: "openAiBaseUrl", label: "Base URL", kind: "url", default: "http://127.0.0.1:8080/v1" },
			{ key: "openAiApiKey", label: "API key", kind: "secret", optional: true },
		],
		modelKey: "openAiModelId",
		listModels: async (v) => ids(await getJson(openAiModelsUrl(v.openAiBaseUrl), bearer(v.openAiApiKey))),
	},
	{
		id: "ollama",
		label: "Ollama",
		fields: [
			{ key: "ollamaBaseUrl", label: "Base URL", kind: "url", default: "http://localhost:11434" },
			{ key: "ollamaApiKey", label: "API key", kind: "secret", optional: true },
		],
		modelKey: "ollamaModelId",
		listModels: async (v) => {
			const data = await getJson(`${trim(v.ollamaBaseUrl)}/api/tags`, bearer(v.ollamaApiKey))
			return Array.isArray(data?.models) ? data.models.map((m: any) => String(m.name)) : []
		},
	},
	{
		id: "lmstudio",
		label: "LM Studio",
		fields: [{ key: "lmStudioBaseUrl", label: "Base URL", kind: "url", default: "http://localhost:1234" }],
		modelKey: "lmStudioModelId",
		listModels: async (v) => ids(await getJson(`${trim(v.lmStudioBaseUrl)}/v1/models`)),
	},
	{
		id: "litellm",
		label: "LiteLLM",
		fields: [
			{ key: "litellmBaseUrl", label: "Base URL", kind: "url", default: "http://localhost:4000" },
			{ key: "litellmApiKey", label: "API key", kind: "secret", optional: true },
		],
		modelKey: "litellmModelId",
		listModels: async (v) => ids(await getJson(openAiModelsUrl(v.litellmBaseUrl), bearer(v.litellmApiKey))),
	},
	{
		id: "openrouter",
		label: "OpenRouter",
		fields: [{ key: "openRouterApiKey", label: "API key", kind: "secret" }],
		modelKey: "openRouterModelId",
		defaultModel: openRouterDefaultModelId,
		listModels: async (v) => {
			// /key valida la API key; /models es público.
			await getJson("https://openrouter.ai/api/v1/key", bearer(v.openRouterApiKey))
			return ids(await getJson("https://openrouter.ai/api/v1/models"))
		},
	},
	staticProvider("anthropic", "Anthropic", "apiKey", anthropicModels, anthropicDefaultModelId, (k) =>
		getJson("https://api.anthropic.com/v1/models", { "x-api-key": k, "anthropic-version": "2023-06-01" }),
	),
	staticProvider("openai-native", "OpenAI", "openAiNativeApiKey", openAiNativeModels, openAiNativeDefaultModelId, (k) =>
		getJson("https://api.openai.com/v1/models", bearer(k)),
	),
	staticProvider("gemini", "Google Gemini", "geminiApiKey", geminiModels, geminiDefaultModelId, (k) =>
		getJson(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`),
	),
	staticProvider("deepseek", "DeepSeek", "deepSeekApiKey", deepSeekModels, deepSeekDefaultModelId, (k) =>
		getJson("https://api.deepseek.com/models", bearer(k)),
	),
	staticProvider("mistral", "Mistral", "mistralApiKey", mistralModels, mistralDefaultModelId, (k) =>
		getJson("https://api.mistral.ai/v1/models", bearer(k)),
	),
	staticProvider("xai", "xAI (Grok)", "xaiApiKey", xaiModels, xaiDefaultModelId, (k) =>
		getJson("https://api.x.ai/v1/models", bearer(k)),
	),
]

export const PROVIDERS: ProviderDef[] = [...PROVIDER_LIST].sort((a, b) => a.label.localeCompare(b.label))

/** C33.04: mensaje legible para un error de conexión (fetch oculta la causa en `cause`). */
export function describeConnectionError(err: any): string {
	if (err?.name === "TimeoutError" || err?.name === "AbortError") return "el servidor no respondió a tiempo"
	const code: string | undefined = err?.cause?.code ?? err?.code
	switch (code) {
		case "ECONNREFUSED":
			return "conexión rechazada: no hay un servidor escuchando en esa dirección"
		case "ENOTFOUND":
		case "EAI_AGAIN":
			return "no se encontró el host (revisa la URL o el DNS)"
		case "ECONNRESET":
			return "el servidor cerró la conexión"
		case "ETIMEDOUT":
		case "UND_ERR_CONNECT_TIMEOUT":
			return "el servidor no respondió a tiempo"
		case "CERT_HAS_EXPIRED":
		case "DEPTH_ZERO_SELF_SIGNED_CERT":
		case "SELF_SIGNED_CERT_IN_CHAIN":
		case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
			return `certificado TLS no válido (${code})`
	}
	if (err instanceof TypeError && /Invalid URL|Failed to parse URL/i.test(String(err.message))) return "la URL no es válida"
	const base = err?.message ?? String(err)
	return code ? `${base} (${code})` : base
}

export function findProvider(id?: string): ProviderDef | undefined {
	return PROVIDERS.find((p) => p.id === id)
}

/**
 * C33.06 (2026-12-23): true si la configuración alcanza para trabajar; si no, se
 * abre el wizard. Mismo criterio que `validateApiConfiguration` en la extensión,
 * salvo que las API key opcionales del catálogo (servidores locales) no se exigen.
 */
export function isCompleteApi(api?: ProviderSettings): boolean {
	if (!api?.apiProvider) return false
	const def = findProvider(api.apiProvider)
	if (!def) return true // fuera del catálogo del wizard: configurado a mano
	const a = api as Record<string, unknown>
	const has = (k: string) => typeof a[k] === "string" && (a[k] as string).trim() !== ""
	// Las URL locales tienen default en el motor; la de OpenAI Compatible no.
	const missing = def.fields.some((f) => !f.optional && (f.kind !== "url" || def.id === "openai") && !has(f.key))
	return !missing && (!!def.defaultModel || has(def.modelKey))
}

/** Arma la ProviderSettings final a partir de los valores del wizard. */
export function toProviderSettings(def: ProviderDef, values: Record<string, string>, model: string): ProviderSettings {
	const out: Record<string, unknown> = { apiProvider: def.id }
	for (const f of def.fields) {
		const v = values[f.key]?.trim()
		if (v) out[f.key] = f.kind === "url" ? trim(v) : v
	}
	out[def.modelKey] = model
	return out as ProviderSettings
}

/**
 * C35.11 (2026-12-23): ventana de contexto a mano. Solo OpenAI Compatible, como en VS Code:
 * los demás proveedores la informan ellos mismos.
 */
export const hasCustomContext = (provider?: string): boolean => provider === "openai"

const MIN_CONTEXT = 1024

/** Tokens escritos por el usuario ("262144", "262.144"); undefined si no es válido. */
export function parseContextWindow(text: string): number | undefined {
	const digits = text.replace(/[\s.,_]/g, "")
	const n = /^\d{1,9}$/.test(digits) ? Number(digits) : 0
	return n >= MIN_CONTEXT ? n : undefined
}

/** Mismo campo que usa VS Code; conserva lo demás que tuviera. */
export const withContextWindow = (api: ProviderSettings, contextWindow: number): ProviderSettings => ({
	...api,
	openAiCustomModelInfo: {
		maxTokens: null,
		supportsPromptCache: false,
		...api.openAiCustomModelInfo,
		contextWindow,
	},
})

/** C35.01 (2026-12-23): modelos del proveedor configurado, para el menú de /model. */
export async function listConfiguredModels(api?: ProviderSettings): Promise<string[]> {
	const def = findProvider(api?.apiProvider)
	if (!def) throw new Error("proveedor sin lista de modelos")
	const values = { ...(api as unknown as Record<string, string>) }
	for (const f of def.fields) if (f.default) values[f.key] ||= f.default
	return def.listModels(values)
}

/** Modelo y endpoint para mostrar (bienvenida y barra de estado). */
export function describeApi(api?: ProviderSettings): { provider: string; model: string; endpoint: string } {
	const a = (api ?? {}) as Record<string, any>
	const def = findProvider(a.apiProvider)
	return {
		provider: def?.label ?? a.apiProvider ?? "—",
		model: String((def && a[def.modelKey]) ?? a.apiModelId ?? "—"),
		endpoint: String(
			a.openAiBaseUrl ?? a.ollamaBaseUrl ?? a.lmStudioBaseUrl ?? a.litellmBaseUrl ?? (def ? "api oficial" : "—"),
		),
	}
}
