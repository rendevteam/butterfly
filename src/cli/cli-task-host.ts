																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																																													/**
 * CliTaskHost — RENCLI (C14)
 *
 * Implementa (estructuralmente) la superficie que el motor agentic usa del
 * "provider" (ClineProvider en la extensión) para poder correr fuera del IDE:
 *   - context (storage)       → ~/.rencli
 *   - getState()              → settings del CLI
 *   - on/off                  → EventEmitter
 *   - log                     → console
 *   - getMcpHub / getSkillsManager → no-op (v1: sin MCP, sin skills)
 *   - postMessage / postState → no-op (canal UI inexistente en CLI)
 *
 * Nota de tipado: se tipan como `any` a propósito para NO importar
 * ClineProvider de este archivo (mantener el host desacoplado del webview).
 * El cast al construir `Task` se hace una única vez en `index.ts`.
 */

import * as os from "node:os"
import * as path from "node:path"
import process from "node:process"
import { EventEmitter } from "node:events"

import { ExtensionMode, CLI_STORAGE_PATH, Uri } from "./vscode-shim"
import { getConfig } from "./config"
import type { ProviderSettings } from "@ren-code/types"

/** Nombre por defecto del perfil de configuración. */
const DEFAULT_PROFILE = "Default"

/** Construye la `ProviderSettings` a partir de config.ts (env → settings.json → defaults). */
export function buildCliApiConfiguration(): ProviderSettings {
	const cfg = getConfig()
	const rawProvider = cfg.provider
	const env = process.env
	const model = env.RENCLI_MODEL || cfg.model || undefined
	const baseUrl = env.RENCLI_BASE_URL || cfg.baseUrl || undefined

	switch (rawProvider) {
		case "ollama":
			return {
				apiProvider: "ollama",
				ollamaModelId: model ?? "qwen2.5-coder:7b",
				ollamaBaseUrl: baseUrl ?? "http://localhost:11434",
			} as ProviderSettings

		case "lmstudio":
			return {
				apiProvider: "lmstudio",
				lmStudioModelId: model ?? "local-model",
				lmStudioBaseUrl: baseUrl ?? "http://localhost:1234/v1",
			} as ProviderSettings

		case "openrouter":
			return {
				apiProvider: "openrouter",
				openRouterApiKey: env.OPENROUTER_API_KEY ?? "sk-or-v1-not-set",
				openRouterModelId: model ?? "anthropic/claude-sonnet-4",
				openRouterBaseUrl: baseUrl ?? undefined,
			} as ProviderSettings

		case "openai":
		case "openai-compatible":
		default:
			// Cualquier endpoint OpenAI-compatible (vLLM, LiteLLM, LM Studio, …)
			return {
				apiProvider: "openai",
				openAiBaseUrl: baseUrl ?? "http://localhost:8000/v1",
				openAiApiKey: env.OPENAI_API_KEY || env.RENCLI_API_KEY || cfg.apiKey || "not-needed",
				openAiModelId: model ?? "local-model",
				openAiCustomModelInfo: {
					maxTokens: null,
					contextWindow: cfg.contextWindow,
					supportsPromptCache: false,
				},
			} as ProviderSettings
	}
}

/** State por defecto para el CLI (autonomía total: auto-aprueba reads/writes/exec). */
function buildCliState(apiConfiguration: ProviderSettings): Record<string, unknown> {
	const cfg = getConfig()
	return {
		// Identidad / modo
		mode: "code",
		currentMode: "code",
		customModes: [],
		customModePrompts: {},
		customInstructions: undefined,
		language: cfg.language,
		agentName: cfg.agent.name,
		agentEmoji: cfg.agent.icon,
		agentColor: cfg.agent.color,

		// API
		apiConfiguration,
		currentApiConfigName: DEFAULT_PROFILE,
		listApiConfigMeta: [
			{
				id: DEFAULT_PROFILE,
				name: DEFAULT_PROFILE,
				provider: apiConfiguration.apiProvider,
			},
		],

		// Checkpoints (off en CLI)
		enableCheckpoints: false,
		checkpointTimeout: 3600,

		// Tools
		// preventFocusDisruption: en CLI las escrituras de archivo (write_to_file,
		// apply_diff, edit_file) pasan por DiffViewProvider.saveDirectly() → fs.writeFile
		// real, en vez del editor de diff de VS Code (no-op en CLI). Sin esto, las
		// escrituras se pierden. (RENCLI, C14)
		experiments: { preventFocusDisruption: true },
		disabledTools: ["switch_mode", "new_task"],
		todoListEnabled: true,
		webSearchEnabled: true,

		// Auto-aprobación (agente autónomo)
		autoApprovalEnabled: true,
		alwaysAllowReadOnly: true,
		alwaysAllowReadOnlyOutsideWorkspace: true,
		alwaysAllowWrite: true,
		alwaysAllowWriteOutsideWorkspace: true,
		alwaysAllowWriteProtected: true,
		alwaysAllowExecute: true,
		allowedCommands: ["*"],
		deniedCommands: [],
		alwaysAllowMcp: false,
		mcpEnabled: false,
		mcpServers: {},
		alwaysAllowModeSwitch: false,
		alwaysAllowSubtasks: false,
		alwaysAllowSearchWeb: true,
		alwaysAllowFollowupQuestions: true,
		followupAutoApproveTimeoutMs: 0,

		// Contexto / diagnostics
		autoCondenseContext: false,
		autoCondenseContextPercent: 95,
		diagnosticsEnabled: true,
		includeDiagnosticMessages: true,
		maxDiagnosticMessages: 10,
		showRooIgnoredFiles: true,
		enableSubfolderRules: false,

		// Limites
		maxImageFileSize: 10,
		maxTotalImageSize: 30,
		writeDelayMs: 0,
		diffFuzzyThreshold: 0.3,
		requestDelaySeconds: 0,

		// Costos
		allowedMaxRequests: Infinity,
		allowedMaxCost: Infinity,
	}
}

/** In-memory ExtensionContext-like para ~/.rencli. */
function buildContext() {
	const stateStore: Record<string, unknown> = {}

	const makeState = () => ({
		get(key: string, defaultValue?: unknown) {
			return key in stateStore ? stateStore[key] : defaultValue
		},
		update(key: string, value: unknown) {
			if (value === undefined) {
				delete stateStore[key]
			} else {
				stateStore[key] = value
			}
			return Promise.resolve()
		},
		keys() {
			return Object.keys(stateStore)
		},
		setKeysForSync() {},
	})

	return {
		globalStoragePath: CLI_STORAGE_PATH,
		globalStorageUri: Uri.file(CLI_STORAGE_PATH),
		extensionUri: Uri.file(CLI_STORAGE_PATH),
		extensionPath: CLI_STORAGE_PATH,
		extensionMode: ExtensionMode.Production,
		subscriptions: [] as unknown[],
		globalState: makeState(),
		workspaceState: makeState(),
		asAbsolutePath(relativePath: string) {
			return path.join(CLI_STORAGE_PATH, relativePath)
		},
	}
}

/**
 * Host del motor para CLI. Estructuralmente compatible con lo que `Task`
 * usa de `provider`. Tipado `any` para no importar ClineProvider.
 */
export class CliTaskHost extends EventEmitter {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	readonly context: any
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	readonly contextProxy: any
	readonly cwd: string
	private apiConfiguration: ProviderSettings
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private taskHistory: Map<string, any>
	private logPrefix: string

	constructor(options?: {
		workspacePath?: string
		apiConfiguration?: ProviderSettings
		logPrefix?: string
	}) {
		super()
		this.cwd = options?.workspacePath ?? process.cwd()
		this.apiConfiguration = options?.apiConfiguration ?? buildCliApiConfiguration()
		this.context = buildContext()
		// ContextProxy expone .globalStorageUri (lo usa FileContextTracker).
		this.contextProxy = { globalStorageUri: this.context.globalStorageUri }
		this.taskHistory = new Map()
		this.logPrefix = options?.logPrefix ?? "[rencli]"

		// Ensurance del directorio de storage.
		try {
			require("node:fs").mkdirSync(CLI_STORAGE_PATH, { recursive: true })
		} catch {
			/* ignore */
		}
	}

	// ── Estado ────────────────────────────────────────────────────────────────
	async getState(): Promise<Record<string, unknown>> {
		return buildCliState(this.apiConfiguration)
	}

	// getValues(): el motor v0.0.66 lo usa para leer settings globales
	// (assistance, buildSummary, promptEvolution, etc.)
	getValues(): Record<string, unknown> {
		return buildCliState(this.apiConfiguration)
	}

	// providerSettingsManager: usado en build-tools para listar perfiles.
	// En CLI hay un solo perfil.
	readonly providerSettingsManager = {
		listConfig: async () => [
			{
				id: DEFAULT_PROFILE,
				name: DEFAULT_PROFILE,
				provider: this.apiConfiguration.apiProvider,
			},
		],
	}

	setApiConfiguration(cfg: ProviderSettings): void {
		this.apiConfiguration = cfg
	}

	// ── Logging ───────────────────────────────────────────────────────────────
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	log(...args: any[]): void {
		// eslint-disable-next-line no-console
		console.log(this.logPrefix, ...args)
	}

	// ── Mutaciones de estado (no-op en CLI) ───────────────────────────────────
	async setProviderProfile(_name: string): Promise<void> {}
	async setMode(_mode: string): Promise<void> {}
	async handleModeSwitch(_mode: string): Promise<void> {}

	// ── Servicios IDE-acoplados (no-op / ausentes en CLI) ─────────────────────
	// MCP deshabilitado (mcpEnabled=false): retorna undefined → build-tools lo
	// maneja (getMcpServerTools(undefined) → []).
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	getMcpHub(): any {
		return undefined
	}
	// Solo método usado por el motor: getSkillsForMode(). Sin skills en v1.
	getSkillsManager() {
		return { getSkillsForMode: (_mode: string) => [] }
	}

	// ── Task history (in-memory) ──────────────────────────────────────────────
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	readonly taskHistoryStore = {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		get: (id: string): any => this.taskHistory.get(id),
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		upsert: (item: any): void => {
			this.taskHistory.set(item.id, item)
		},
		delete: (id: string): void => {
			this.taskHistory.delete(id)
		},
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		getAll: (): any[] => Array.from(this.taskHistory.values()),
	}

	async updateTaskHistory(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		item: any,
	): Promise<void> {
		if (item?.id) this.taskHistory.set(item.id, item)
	}

	// ── Canal UI (no-op en CLI) ───────────────────────────────────────────────
	async postMessageToWebview(_msg?: unknown): Promise<void> {}
	async postStateToWebviewWithoutTaskHistory(): Promise<void> {}
	async postStateToWebview(): Promise<void> {}

	// ── Webview URI (GenerateImageTool) ───────────────────────────────────────
	convertToWebviewUri(p: string): string {
		return Uri.file(p).toString()
	}
}

/** Helper: path de storage (para que el usuario sepa dónde vive la config). */
export function getStoragePath(): string {
	return CLI_STORAGE_PATH
}

export { os }
