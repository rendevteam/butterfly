/**
 * config.ts — Capa de configuración del CLI (C31.03)
 *
 * ÚNICO lugar donde viven los defaults. Todos los demás archivos
 * importan de aquí. El usuario edita ~/.rencli/settings.json.
 *
 * Precedencia (de menor a mayor):
 *   1. Defaults internos (este archivo)
 *   2. ~/.rencli/settings.json
 *   3. Variables de entorno RENCLI_*
 */

import * as fs from "node:fs"
import * as path from "node:path"
import { CLI_STORAGE_PATH } from "./vscode-shim"

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export interface CliAgentConfig {
	name: string
	icon: string
	color: string
}

export interface CliConfig {
	agent: CliAgentConfig
	provider: string
	model: string
	baseUrl: string
	apiKey: string
	language: string
	contextWindow: number
}

// ──────────────────────────────────────────────────────────────────────────────
// Defaults (ÚNICO lugar con hardcoded values)
// ──────────────────────────────────────────────────────────────────────────────

const DEFAULTS: CliConfig = {
	agent: {
		name: "Ren",
		icon: "🦎",
		color: "navy",
	},
	provider: "openai-compatible",
	model: "",
	baseUrl: "",
	apiKey: "",
	language: "es",
	contextWindow: 128_000,
}

// ──────────────────────────────────────────────────────────────────────────────
// Load
// ──────────────────────────────────────────────────────────────────────────────

/** Lee ~/.rencli/settings.json (una vez). Devuelve {} si no existe. */
function readSettingsFile(): Record<string, any> {
	try {
		const file = path.join(CLI_STORAGE_PATH, "settings.json")
		return JSON.parse(fs.readFileSync(file, "utf8"))
	} catch {
		return {}
	}
}

/**
 * Carga la configuración completa del CLI.
 * Combina defaults + settings.json + env vars.
 */
export function loadConfig(): CliConfig {
	const file = readSettingsFile()
	const env = process.env

	// Agent (de settings.json.agent, con fallback a keys planas legacy)
	const agent: CliAgentConfig = {
		name: file.agent?.name ?? file.agentName ?? env.RENCLI_AGENT_NAME ?? DEFAULTS.agent.name,
		icon: file.agent?.icon ?? file.agentEmoji ?? env.RENCLI_AGENT_ICON ?? DEFAULTS.agent.icon,
		color: file.agent?.color ?? file.agentColor ?? env.RENCLI_AGENT_COLOR ?? DEFAULTS.agent.color,
	}

	// Provider / model / endpoint
	const provider = env.RENCLI_PROVIDER ?? env.RENCLI_API_PROVIDER ?? file.provider ?? DEFAULTS.provider
	const model = env.RENCLI_MODEL ?? file.model ?? DEFAULTS.model
	const baseUrl = env.RENCLI_BASE_URL ?? file.baseUrl ?? DEFAULTS.baseUrl
	const apiKey = env.RENCLI_API_KEY ?? file.apiKey ?? DEFAULTS.apiKey
	const language = file.language ?? DEFAULTS.language
	const contextWindow = env.RENCLI_CONTEXT_WINDOW
		? parseInt(env.RENCLI_CONTEXT_WINDOW, 10)
		: file.contextWindow ?? DEFAULTS.contextWindow

	return { agent, provider, model, baseUrl, apiKey, language, contextWindow }
}

// ──────────────────────────────────────────────────────────────────────────────
// Singleton (lazy)
// ──────────────────────────────────────────────────────────────────────────────

let _config: CliConfig | null = null

/** Devuelve la config (cacheada tras la primera llamada). */
export function getConfig(): CliConfig {
	if (!_config) {
		_config = loadConfig()
	}
	return _config
}

/** Forza reload (para /agent en caliente). */
export function reloadConfig(): CliConfig {
	_config = loadConfig()
	return _config
}
