/**
 * config.ts — Capa de configuración del CLI (C31.03, C33.01)
 *
 * ÚNICO lugar donde viven los defaults. Todos los demás archivos
 * importan de aquí. El wizard escribe ~/.rencli/settings.json.
 *
 * Precedencia (de menor a mayor):
 *   1. Defaults internos (este archivo)
 *   2. ~/.rencli/settings.json
 *   3. Variables de entorno RENCLI_*
 *
 * C33.01 (2026-12-23): el proveedor se guarda como `apiConfiguration`
 * (ProviderSettings del motor, igual que en la extensión). Las keys planas
 * legacy (provider/model/baseUrl/apiKey) se siguen leyendo.
 */

import * as fs from "node:fs"
import * as path from "node:path"

import type { ProviderSettings } from "@ren-code/types"

import { CLI_STORAGE_PATH } from "./vscode-shim"
import { findProvider, isCompleteApi } from "./providers"

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export interface CliAgentConfig {
	name: string
	/** Slug del icono (misma paleta que la extensión: bot, cpu, zap…). */
	icon: string
	color: string
}

export interface CliConfig {
	agent: CliAgentConfig
	/** Configuración del proveedor (formato del motor) o undefined si falta. */
	apiConfiguration?: ProviderSettings
	language: string
	contextWindow: number
	/** C35.09: mostrar el razonamiento (CoT) en la conversación. */
	showReasoning: boolean
}

/** Contenido de ~/.rencli/settings.json. */
export interface CliSettingsFile {
	agent?: Partial<CliAgentConfig>
	apiConfiguration?: ProviderSettings
	language?: string
	contextWindow?: number
	showReasoning?: boolean
	// legacy (C31)
	provider?: string
	model?: string
	baseUrl?: string
	apiKey?: string
	agentName?: string
	agentEmoji?: string
	agentColor?: string
}

// ──────────────────────────────────────────────────────────────────────────────
// Defaults (ÚNICO lugar con hardcoded values)
// ──────────────────────────────────────────────────────────────────────────────

export const DEFAULT_AGENT: CliAgentConfig = { name: "Ren", icon: "bot", color: "navy" }

const DEFAULTS = {
	language: "es",
	contextWindow: 128_000,
	showReasoning: true,
}

export const SETTINGS_FILE = path.join(CLI_STORAGE_PATH, "settings.json")
/** C35.09: instrucciones personalizadas para el agente. También se puede editar a mano. */
export const INSTRUCTIONS_FILE = path.join(CLI_STORAGE_PATH, "instructions.md")

// ──────────────────────────────────────────────────────────────────────────────
// Lectura / escritura
// ──────────────────────────────────────────────────────────────────────────────

export function readSettingsFile(): CliSettingsFile {
	try {
		return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"))
	} catch {
		return {}
	}
}

/**
 * Mezcla `patch` en settings.json y lo guarda con permisos 0600 (contiene la
 * API key). Escritura atómica: archivo temporal + rename.
 */
export function writeSettingsFile(patch: Partial<CliSettingsFile>): void {
	const next = { ...readSettingsFile(), ...patch }
	writePrivate(SETTINGS_FILE, JSON.stringify(next, null, 2) + "\n")
	_config = null
}

function writePrivate(file: string, content: string): void {
	fs.mkdirSync(CLI_STORAGE_PATH, { recursive: true, mode: 0o700 })
	const tmp = `${file}.${process.pid}.tmp`
	fs.writeFileSync(tmp, content, { mode: 0o600 })
	fs.renameSync(tmp, file)
	fs.chmodSync(file, 0o600)
}

/** Se lee en cada petición: lo editado vale desde el siguiente mensaje. */
export function readInstructions(): string {
	try {
		return fs.readFileSync(INSTRUCTIONS_FILE, "utf8")
	} catch {
		return ""
	}
}

/** Sin texto, se borra el archivo. */
export function writeInstructions(text: string): void {
	if (text.trim()) writePrivate(INSTRUCTIONS_FILE, text.trimEnd() + "\n")
	else fs.rmSync(INSTRUCTIONS_FILE, { force: true })
}

/** Identidad del agente. Quita las claves antiguas (C31), que dejarían de tener sentido. */
export function saveAgent(agent: Partial<CliAgentConfig>): void {
	writeSettingsFile({ agent, agentName: undefined, agentEmoji: undefined, agentColor: undefined })
}

/**
 * C35.09: proveedor elegido en /settings. Con el mismo proveedor conserva lo que el
 * formulario no muestra (p. ej. la ventana de contexto importada de VS Code).
 */
export function saveProvider(api: ProviderSettings): void {
	const prev = readSettingsFile().apiConfiguration as Record<string, unknown> | undefined
	const def = findProvider(api.apiProvider)
	const kept = prev?.apiProvider === api.apiProvider ? { ...prev } : {}
	for (const f of def?.fields ?? []) delete kept[f.key]
	// Lo elegido aquí manda sobre --model y RENCLI_* en esta sesión.
	for (const k of ["PROVIDER", "API_PROVIDER", "MODEL", "BASE_URL", "API_KEY"]) delete process.env[`RENCLI_${k}`]
	writeSettingsFile({
		apiConfiguration: { ...kept, ...api } as ProviderSettings,
		provider: undefined,
		model: undefined,
		baseUrl: undefined,
		apiKey: undefined,
	})
}

/** Convierte las keys planas legacy (C31) a ProviderSettings. */
function legacyApiConfiguration(file: CliSettingsFile, contextWindow: number): ProviderSettings | undefined {
	if (!file.provider && !file.baseUrl && !file.model) return undefined
	switch (file.provider) {
		case "ollama":
			return { apiProvider: "ollama", ollamaModelId: file.model, ollamaBaseUrl: file.baseUrl }
		case "lmstudio":
			return { apiProvider: "lmstudio", lmStudioModelId: file.model, lmStudioBaseUrl: file.baseUrl }
		default:
			return {
				apiProvider: "openai",
				openAiBaseUrl: file.baseUrl,
				openAiApiKey: file.apiKey,
				openAiModelId: file.model,
				openAiCustomModelInfo: { maxTokens: null, contextWindow, supportsPromptCache: false },
			} as ProviderSettings
	}
}

/** Aplica overrides de entorno (RENCLI_*) sobre la configuración del proveedor. */
function applyEnvOverrides(cfg: ProviderSettings | undefined): ProviderSettings | undefined {
	const env = process.env
	const provider = env.RENCLI_PROVIDER ?? env.RENCLI_API_PROVIDER
	if (!cfg && !provider) return undefined
	const apiProvider = provider === "openai-compatible" ? "openai" : provider
	const out: Record<string, unknown> = { ...(cfg ?? {}) }
	if (apiProvider) out.apiProvider = apiProvider
	const p = out.apiProvider as string
	const modelKey = p === "ollama" ? "ollamaModelId" : p === "lmstudio" ? "lmStudioModelId" : "openAiModelId"
	const urlKey = p === "ollama" ? "ollamaBaseUrl" : p === "lmstudio" ? "lmStudioBaseUrl" : "openAiBaseUrl"
	if (env.RENCLI_MODEL) out[modelKey] = env.RENCLI_MODEL
	if (env.RENCLI_BASE_URL) out[urlKey] = env.RENCLI_BASE_URL
	if (env.RENCLI_API_KEY && p === "openai") out.openAiApiKey = env.RENCLI_API_KEY
	return out as ProviderSettings
}

export function loadConfig(): CliConfig {
	const file = readSettingsFile()
	const env = process.env

	const agent: CliAgentConfig = {
		name: env.RENCLI_AGENT_NAME ?? file.agent?.name ?? file.agentName ?? DEFAULT_AGENT.name,
		icon: env.RENCLI_AGENT_ICON ?? file.agent?.icon ?? DEFAULT_AGENT.icon,
		color: env.RENCLI_AGENT_COLOR ?? file.agent?.color ?? file.agentColor ?? DEFAULT_AGENT.color,
	}

	const contextWindow = env.RENCLI_CONTEXT_WINDOW
		? parseInt(env.RENCLI_CONTEXT_WINDOW, 10)
		: file.contextWindow ?? DEFAULTS.contextWindow

	const apiConfiguration = applyEnvOverrides(file.apiConfiguration ?? legacyApiConfiguration(file, contextWindow))

	return {
		agent,
		apiConfiguration,
		language: file.language ?? DEFAULTS.language,
		contextWindow,
		showReasoning: file.showReasoning ?? DEFAULTS.showReasoning,
	}
}

/** C35.11: ventana de contexto vigente para OpenAI Compatible. */
export const customContextWindow = (): number =>
	getConfig().apiConfiguration?.openAiCustomModelInfo?.contextWindow ?? getConfig().contextWindow

/** true si hay un proveedor configurado y completo (si no, se abre el wizard). */
export function isConfigured(cfg: CliConfig = getConfig()): boolean {
	return isCompleteApi(cfg.apiConfiguration)
}

/**
 * C33.09 (2026-12-23): `/model`. Cambia el modelo de esta sesión y lo guarda si el
 * proveedor está en settings.json. Un `--model` / RENCLI_MODEL previo deja de mandar.
 */
export function setModel(id: string): void {
	const file = readSettingsFile()
	const def = findProvider(getConfig().apiConfiguration?.apiProvider)
	if (!def) return
	if (file.apiConfiguration?.apiProvider === def.id) {
		delete process.env.RENCLI_MODEL
		writeSettingsFile({ apiConfiguration: { ...file.apiConfiguration, [def.modelKey]: id } })
	} else {
		process.env.RENCLI_MODEL = id
	}
	reloadConfig()
}

// ──────────────────────────────────────────────────────────────────────────────
// Singleton (lazy)
// ──────────────────────────────────────────────────────────────────────────────

let _config: CliConfig | null = null

export function getConfig(): CliConfig {
	if (!_config) {
		_config = loadConfig()
	}
	return _config
}

export function reloadConfig(): CliConfig {
	_config = loadConfig()
	return _config
}
