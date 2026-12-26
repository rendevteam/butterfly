import { z } from "zod"

import { codebaseIndexConfigSchema, codebaseIndexModelsSchema } from "./codebase-index.js"
import { experimentsSchema } from "./experiment.js"
import { historyItemSchema } from "./history.js"
import { customModePromptsSchema, customSupportPromptsSchema, modeConfigSchema } from "./mode.js"
import {
	type ProviderSettings,
	PROVIDER_SETTINGS_KEYS,
	providerSettingsEntrySchema,
	providerSettingsSchema,
} from "./provider-settings.js"
import { toolNamesSchema } from "./tool.js"
import { type Keys } from "./type-fu.js"
import { languagesSchema } from "./vscode.js"

/**
 * Default delay in milliseconds after writes to allow diagnostics to detect potential problems.
 * This delay is particularly important for Go and other languages where tools like goimports
 * need time to automatically clean up unused imports.
 */
export const DEFAULT_WRITE_DELAY_MS = 1000

/**
 * Default values for the "auto-close files Zoo opened" settings.
 *
 * These are defined once here and consumed by every site that reads the setting
 * (DiffViewProvider save/revert, ClineProvider state serialization, and the
 * UISettings checkboxes) so there is a single source of truth for the default
 * behavior. Auto-closing edited tabs is opt-in: by default, files Zoo edits stay
 * open in the editor (the long-standing behavior). Users who want to save
 * context tokens by closing the edited tab after each edit can enable it.
 */
export const DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES = false
export const DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES_AFTER_USER_EDITED = false
export const DEFAULT_AUTO_CLOSE_ZOO_OPENED_NEW_FILES = false

/**
 * Default fuzzy matching threshold for the multi-search-replace diff strategy.
 * A value of 1.0 (exact match) is used by default for safety, especially when
 * auto-approval for writes is enabled. This prevents unintended changes from
 * being applied due to minor mismatches. Users can lower this threshold manually
 * in settings to reduce "Edit Unsuccessful" errors caused by minor whitespace
 * or formatting differences, accepting a higher risk of unintended edits.
 */
export const DEFAULT_DIFF_FUZZY_THRESHOLD = 1.0

/**
 * Terminal output preview size options for persisted command output.
 *
 * Controls how much command output is kept in memory as a "preview" before
 * the LLM decides to retrieve more via `read_command_output`. Larger previews
 * mean more immediate context but consume more of the context window.
 *
 * - `small`: 5KB preview - Best for long-running commands with verbose output
 * - `medium`: 10KB preview - Balanced default for most use cases
 * - `large`: 20KB preview - Best when commands produce critical info early
 *
 * @see OutputInterceptor - Uses this setting to determine when to spill to disk
 * @see PersistedCommandOutput - Contains the resulting preview and artifact reference
 */
export type TerminalOutputPreviewSize = "small" | "medium" | "large"

/**
 * Byte limits for each terminal output preview size.
 *
 * Maps preview size names to their corresponding byte thresholds.
 * When command output exceeds these thresholds, the excess is persisted
 * to disk and made available via the `read_command_output` tool.
 */
export const TERMINAL_PREVIEW_BYTES: Record<TerminalOutputPreviewSize, number> = {
	small: 5 * 1024, // 5KB
	medium: 10 * 1024, // 10KB
	large: 20 * 1024, // 20KB
}

/**
 * Default terminal output preview size.
 * The "medium" (10KB) setting provides a good balance between immediate
 * visibility and context window conservation for most use cases.
 */
export const DEFAULT_TERMINAL_OUTPUT_PREVIEW_SIZE: TerminalOutputPreviewSize = "medium"

/**
 * Minimum checkpoint timeout in seconds.
 */
export const MIN_CHECKPOINT_TIMEOUT_SECONDS = 10

/**
 * Maximum checkpoint timeout in seconds.
 */
export const MAX_CHECKPOINT_TIMEOUT_SECONDS = 60

/**
 * Default checkpoint timeout in seconds.
 */
export const DEFAULT_CHECKPOINT_TIMEOUT_SECONDS = 15

/**
 * C9.01 (2026-08-18): Agent naming — default identity of the assistant.
 *
 * The user can personalize the agent's display name and a representative
 * emoji during onboarding. These are the fallback values used when the
 * user has not configured anything (or chose to "skip"). The internal
 * agent identity remains "Ren" (the display alias only affects the
 * presentation layer, see ciclo9/agent-naming.md).
 * @default "Ren"
 */
export const DEFAULT_AGENT_NAME = "Ren"

/** C38.01 (2026-12-25): what to do when the context is full. */
export const CONTEXT_STRATEGIES = ["condense", "truncate"] as const
export type ContextStrategy = (typeof CONTEXT_STRATEGIES)[number]
export const DEFAULT_CONTEXT_STRATEGY: ContextStrategy = "condense"
export const DEFAULT_TRUNCATE_KEEP_PERCENT = 50
/** C38.02: decide how much to keep from the use of the context, or always the same share. */
export const TRUNCATE_KEEP_MODES = ["smart", "fixed"] as const
export type TruncateKeepMode = (typeof TRUNCATE_KEEP_MODES)[number]
export const DEFAULT_TRUNCATE_KEEP_MODE: TruncateKeepMode = "smart"

/**
 * C38.02 (2026-12-25): share of the conversation to keep, in %, for a given use of the window (0 to 1).
 *
 * A sigmoid: with room left it trims little, and close to the limit it frees most of the space
 * (25% used keeps 83%, 50% keeps 60%, 75% keeps 41%, 99% keeps 33%). The parameters were chosen so
 * that `use * share` never decreases: a fuller context never ends up with less memory than an emptier
 * one. A steeper curve breaks that; the tests check it.
 */
export function smartKeepPercent(use: number): number {
	const LEAST = 30
	const MOST = 100
	const CENTER = 0.45
	const STEEPNESS = 5.5
	const bounded = Math.min(1, Math.max(0, use))
	return LEAST + (MOST - LEAST) / (1 + Math.exp(STEEPNESS * (bounded - CENTER)))
}
export const MIN_TRUNCATE_KEEP_PERCENT = 10
export const MAX_TRUNCATE_KEEP_PERCENT = 90

/**
 * C19.02 (2026-10-26): Default Lucide icon name for the agent.
 * Replaces the former emoji system. The value is a lowercase Lucide icon
 * name (e.g. "bot", "cpu", "zap"). The UI resolves it via a lookup map.
 * @default "bot"
 */
export const DEFAULT_AGENT_ICON = "bot"

/**
 * C9.03 (2026-08-19): Agent border color — color of the visual thread line
 * in the chat. Limited to a curated palette that works in light + dark themes
 * at 40% opacity. Each slug maps to light/dark variants in index.css.
 * @default "navy"
 */
export const AGENT_BORDER_COLORS = ["navy", "mint", "cyan", "coral", "amber", "neutral", "steel", "plum", "slate"] as const
export type AgentBorderColor = (typeof AGENT_BORDER_COLORS)[number]
export const DEFAULT_AGENT_COLOR: AgentBorderColor = "navy"

// C21.02 (2026-11-02): Presets de movimiento (motion framework)
export const CHAT_MOTION_PRESETS = ["calm", "flow"] as const
export type ChatMotionPreset = (typeof CHAT_MOTION_PRESETS)[number]
export const DEFAULT_CHAT_MOTION: ChatMotionPreset = "calm"

/**
 * C39.05 (2026-12-26): shape of the line that goes with each chat message (hilo conductor).
 * Each slug maps to a [data-thread="..."] block in index.css; the color comes from `agentColor`.
 */
export const CHAT_THREAD_STYLES = [
	"plain",
	"branch",
	"dots",
	"dot",
	"glow",
	"descend",
	"fade",
	"bar",
	"halo",
] as const
export type ChatThreadStyle = (typeof CHAT_THREAD_STYLES)[number]
export const DEFAULT_CHAT_THREAD_STYLE: ChatThreadStyle = "plain"

/**
 * Búsqueda Web (2026-10-10): URL base por defecto del motor SearXNG.
 *
 * La herramienta `search_web` consulta un motor SearXNG (`/search?format=json`).
 * Este valor es el endpoint predeterminado; el usuario puede sobrescribirlo desde
 * Settings → "Búsqueda Web" (campo `searxngUrl`). Si el usuario no configura nada,
 * se usa este valor.
 * @default "https://searxng.rendev.cl"
 */
export const DEFAULT_SEARXNG_URL = "https://searxng.rendev.cl"

/**
 * C7.01 (2026-08-16): Autocompletado inteligente — configuración del modelo.
 *
 * El autocompletado es un segundo consumidor de LLM desacoplado de `Task`
 * (ver `src/core/autocomplete/`). Local-first: el default apunta a Ollama.
 * La UI (pestaña "Autocompletado") guarda este objeto como un solo blob vía
 * `updateSettings` → `contextProxy.setValue("autocompleteSettings", …)` →
 * persiste con el botón "Guardar".
 */
export const autocompleteSettingsSchema = z.object({
	/** Habilita/deshabilita el autocompletado. @default false */
	enabled: z.boolean().optional(),
	/** Base URL OpenAI-compatible (local-first). @default http://localhost:11434/v1 */
	baseUrl: z.string().optional(),
	/** Clave API (Ollama acepta cualquier valor). */
	apiKey: z.string().optional(),
	/** Modelo pequeño sin razonamiento. @default qwen2.5-coder:1.5b */
	modelId: z.string().optional(),
	/** Contexto adicional opcional. */
	context: z
		.object({
			/** Incluir los últimos mensajes del usuario de la tarea activa. @default false */
			includeRecentMessages: z.boolean().optional(),
			/** Número de mensajes a incluir. @default 3 */
			recentMessageCount: z.number().int().min(0).max(10).optional(),
			/** Tope de caracteres del bloque de mensajes. @default 800 */
			recentMessageMaxChars: z.number().int().min(100).max(4000).optional(),
		})
		.optional(),
})

export type AutocompleteSettings = z.infer<typeof autocompleteSettingsSchema>

/** Valores por defecto (fuente única de verdad para UI y backend). */
export const DEFAULT_AUTOCOMPLETE_SETTINGS: Required<AutocompleteSettings> & {
	context: NonNullable<AutocompleteSettings["context"]>
} = {
	enabled: false,
	baseUrl: "http://localhost:11434/v1",
	apiKey: "ollama",
	modelId: "qwen2.5-coder:1.5b",
	context: {
		includeRecentMessages: false,
		recentMessageCount: 3,
		recentMessageMaxChars: 800,
	},
}

/**
 * GlobalSettings
 */

export const globalSettingsSchema = z.object({
	currentApiConfigName: z.string().optional(),
	listApiConfigMeta: z.array(providerSettingsEntrySchema).optional(),
	pinnedApiConfigs: z.record(z.string(), z.boolean()).optional(),

	lastShownAnnouncementId: z.string().optional(),
	customInstructions: z.string().optional(),
	taskHistory: z.array(historyItemSchema).optional(),
	dismissedUpsells: z.array(z.string()).optional(),

	// Image generation settings (experimental) - flattened for simplicity
	imageGenerationProvider: z.enum(["openrouter"]).optional(),
	openRouterImageApiKey: z.string().optional(),
	openRouterImageGenerationSelectedModel: z.string().optional(),

	customCondensingPrompt: z.string().optional(),

	autoApprovalEnabled: z.boolean().optional(),
	alwaysAllowReadOnly: z.boolean().optional(),
	alwaysAllowReadOnlyOutsideWorkspace: z.boolean().optional(),
	alwaysAllowWrite: z.boolean().optional(),
	alwaysAllowWriteOutsideWorkspace: z.boolean().optional(),
	alwaysAllowWriteProtected: z.boolean().optional(),
	writeDelayMs: z.number().min(0).optional(),
	/**
	 * Fuzzy matching threshold for the multi-search-replace diff strategy.
	 * Range: 0.5 (50% minimum similarity) to 1.0 (exact match only).
	 * `@default` 1.0
	 */
	diffFuzzyThreshold: z.number().min(0.5).max(1).optional(),
	requestDelaySeconds: z.number().optional(),
	alwaysAllowMcp: z.boolean().optional(),
	alwaysAllowModeSwitch: z.boolean().optional(),
	alwaysAllowSubtasks: z.boolean().optional(),
	alwaysAllowExecute: z.boolean().optional(),
	alwaysAllowFollowupQuestions: z.boolean().optional(),
	// C4.01 (2026-08-11): Auto-approval for search_web
	alwaysAllowSearchWeb: z.boolean().optional(),
	followupAutoApproveTimeoutMs: z.number().optional(),
	allowedCommands: z.array(z.string()).optional(),
	deniedCommands: z.array(z.string()).optional(),
	commandExecutionTimeout: z.number().optional(),
	commandTimeoutAllowlist: z.array(z.string()).optional(),
	preventCompletionWithOpenTodos: z.boolean().optional(),
	allowedMaxRequests: z.number().nullish(),
	allowedMaxCost: z.number().nullish(),
	autoCondenseContext: z.boolean().optional(),
	autoCondenseContextPercent: z.number().optional(),
	/** C38.01 (2026-12-25): summarize the conversation, or keep only its most recent part. */
	contextStrategy: z.enum(CONTEXT_STRATEGIES).optional(),
	truncateKeepMode: z.enum(TRUNCATE_KEEP_MODES).optional(),
	/** C38.01: part of the conversation kept in "fixed" mode, in % of its tokens. */
	truncateKeepPercent: z.number().min(MIN_TRUNCATE_KEEP_PERCENT).max(MAX_TRUNCATE_KEEP_PERCENT).optional(),

	/**
	 * C16.01 (2026-10-24): Context Budget Awareness — configuración de notificaciones
	 * de presupuesto de contexto inyectadas al modelo en umbrales (init, 50%, 75%).
	 * Default: todo activado con templates en inglés.
	 */
	contextBudget: z
		.object({
			enabled: z.boolean().default(true),
			init: z.boolean().default(true),
			mid: z.boolean().default(true),
			high: z.boolean().default(true),
			initMessage: z.string().optional(),
			midMessage: z.string().optional(),
			highMessage: z.string().optional(),
		})
		.optional(),

	/**
	 * C17.01 (2026-10-25): Asistencia en paralelo — delegar side-quests a un modelo
	 * secundario OpenAI-compatible que corre en paralelo al modelo principal.
	 * `defaultProfile` es el nombre de un perfil de provider (mismo abanico que el principal).
	 * Default: deshabilitado.
	 *
	 * C17.02 (2026-10-25): `autoApproveAll` — cuando true, el modelo secundario (ghost)
	 * auto-aprueba sus acciones de escritura/ejecución sin supervisión del usuario.
	 * Read-only tools y `ask_followup_question` siEMPRE se auto-aproban (independiente
	 * de este flag). Default: false (las acciones de escritura/ejecución del ghost se
	 * presentan al usuario en una mini-sección de aprobación en el chat del principal).
	 */
	assistance: z
		.object({
			enabled: z.boolean().default(false),
			defaultProfile: z.string().optional(),
			timeoutMs: z.number().optional(),
			maxConcurrent: z.number().optional(),
			autoApproveAll: z.boolean().default(false),
			// C18.01 (2026-10-25): scope control — when false, the action is auto-denied
			// (no approval card shown, ghost just makes forward progress).
			allowWrites: z.boolean().default(true),
			allowCommands: z.boolean().default(true),
			// C18.06 (2026-10-25): hard cap on tool calls the ghost can perform. When reached,
			// the ghost is stopped and its partial result is captured (same as Stop & Capture).
			// undefined = no limit (current behavior). Default: undefined.
			maxActions: z.number().int().min(1).optional(),
		})
		.optional(),

	/**
		* C20.01 (2026-10-27): Dynamic Summary — progressive markdown artifact for session continuity.
		* When enabled, the model can call `build_summary` to incrementally write session notes
		* to a local .md file. Default: disabled (opt-in).
		*/
	buildSummary: z
		.object({
			enabled: z.boolean().default(false),
			/** Base directory for summary artifacts. Default: ~/.butterfly/summaries/ */
			baseDir: z.string().nullish(),
			/** Level of detail: concise (one phrase per event) or detailed (includes reasoning). */
			detail: z.enum(["concise", "detailed"]).optional(),
		})
		.optional(),

	/**
	 * C25.01 (2026-11-07): Agent Evolution — durable system-prompt improvements proposed
	 * by the agent during a task. The user approves/rejects each entry via the
	 * PromptEvolutionCard in the chat; approved entries are injected into the
	 * "PROMPT EVOLUTION" section of the system prompt, capped by maxTokens with LRU
	 * rotation. Default: disabled (opt-in) — `enabled` is the master switch.
	 */
	promptEvolution: z
		.object({
			enabled: z.boolean().default(false),
			/** Maximum token budget for the PROMPT EVOLUTION section (rotation drops oldest past it). */
			maxTokens: z.number().int().min(200).optional(),
			/** Approved entries (insertion order = recency). Managed from Settings. */
			entries: z
				.array(
					z.object({
						section: z.string(),
						title: z.string(),
						instruction: z.string(),
						rationale: z.string(),
					}),
				)
				.default([]),
		})
		.optional(),

	/**
		* Whether to include current time in the environment details
		* @default false
		*/
	includeCurrentTime: z.boolean().optional(),
	/**
	 * Whether to include current cost in the environment details
	 * @default false
	 */
	includeCurrentCost: z.boolean().optional(),
	/**
	 * Maximum number of git status file entries to include in the environment details.
	 * Set to 0 to disable git status. The header (branch, commits) is always included when > 0.
	 * @default 0
	 */
	maxGitStatusFiles: z.number().optional(),

	/**
	 * Búsqueda Web (2026-10-10): URL base del motor SearXNG usado por `search_web`.
	 * Sobrescribe el valor hardcodeado (DEFAULT_SEARXNG_URL) cuando el usuario
	 * configura un endpoint propio desde Settings. Si está vacío/nulo, se usa el default.
	 * @default undefined (usa DEFAULT_SEARXNG_URL)
	 */
	searxngUrl: z.string().nullish(),

	/**
	 * Voz (2026-10-11): Endpoint de Whisper para transcripción de audio.
	 * El usuario configura la URL de un servidor Whisper compatible (formato OpenAI).
	 * Si está vacío/nulo, la entrada por voz está deshabilitada.
	 * @default undefined (deshabilitado)
	 */
	whisperUrl: z.string().nullish(),

	/**
	 * C22.02 (2026-10-29): URL del servicio prefill-monitor.
	 * El servicio expone el estado del prefill del llama-server vía HTTP.
	 * Si está vacío/nulo, el monitor del prefill no se activa.
	 * @default undefined
	 */
	prefillServiceUrl: z.string().nullish(),

	/**
	 * C22.02 (2026-10-29): API key del servicio prefill-monitor.
	 * Se envía como Bearer token en el header Authorization.
	 * @default undefined (sin auth — solo si el servicio tiene DISABLE_AUTH=true)
	 */
	prefillServiceApiKey: z.string().nullish(),

	/**
	 * C22.04 (2026-10-29): Intervalo de polling del monitor de prefill (ms).
	 * @default undefined (usa 100ms)
	 */
	prefillPollMs: z.number().nullish(),

	/**
	 * Whether to include diagnostic messages (errors, warnings) in tool outputs
	 * @default true
	 */
	includeDiagnosticMessages: z.boolean().optional(),
	/**
	 * Maximum number of diagnostic messages to include in tool outputs
	 * @default 10
	 */
	maxDiagnosticMessages: z.number().optional(),

	enableCheckpoints: z.boolean().optional(),
	checkpointTimeout: z
		.number()
		.int()
		.min(MIN_CHECKPOINT_TIMEOUT_SECONDS)
		.max(MAX_CHECKPOINT_TIMEOUT_SECONDS)
		.optional(),

	ttsEnabled: z.boolean().optional(),
	ttsSpeed: z.number().optional(),
	soundEnabled: z.boolean().optional(),
	soundVolume: z.number().optional(),

	maxOpenTabsContext: z.number().optional(),
	maxWorkspaceFiles: z.number().optional(),
	showRooIgnoredFiles: z.boolean().optional(),
	enableSubfolderRules: z.boolean().optional(),
	maxImageFileSize: z.number().optional(),
	maxTotalImageSize: z.number().optional(),

	terminalOutputPreviewSize: z.enum(["small", "medium", "large"]).optional(),
	terminalShellIntegrationTimeout: z.number().optional(),
	terminalShellIntegrationDisabled: z.boolean().optional(),
	terminalCommandDelay: z.number().optional(),
	terminalPowershellCounter: z.boolean().optional(),
	terminalZshClearEolMark: z.boolean().optional(),
	terminalZshOhMy: z.boolean().optional(),
	terminalZshP10k: z.boolean().optional(),
	terminalZdotdir: z.boolean().optional(),
	terminalProfile: z.string().optional(),
	execaShellPath: z.string().optional(),

	diagnosticsEnabled: z.boolean().optional(),
	autoCloseZooOpenedFiles: z.boolean().optional(),
	autoCloseZooOpenedFilesAfterUserEdited: z.boolean().optional(),
	autoCloseZooOpenedNewFiles: z.boolean().optional(),

	rateLimitSeconds: z.number().optional(),
	experiments: experimentsSchema.optional(),

	codebaseIndexModels: codebaseIndexModelsSchema.optional(),
	codebaseIndexConfig: codebaseIndexConfigSchema.optional(),

	language: languagesSchema.optional(),

	mcpEnabled: z.boolean().optional(),

	mode: z.string().optional(),
	modeApiConfigs: z.record(z.string(), z.string()).optional(),
	customModes: z.array(modeConfigSchema).optional(),
	customModePrompts: customModePromptsSchema.optional(),
	customSupportPrompts: customSupportPromptsSchema.optional(),
	enhancementApiConfigId: z.string().optional(),
	includeTaskHistoryInEnhance: z.boolean().optional(),
	historyPreviewCollapsed: z.boolean().optional(),
	reasoningBlockCollapsed: z.boolean().optional(),
	/**
	 * When enabled, consecutive tool call messages are grouped into a compact
	 * display (one line per tool with status icon) with a summary header
	 * ("N herramientas") when ≥3 are consecutive. Click to expand detail.
	 * @default false
	 */
	groupByToolCalls: z.boolean().optional(),
	/**
	 * When enabled, files read or manipulated by the agent are automatically
	 * opened as tabs in the VS Code editor for visibility.
	 * @default false
	 */
	autoOpenFiles: z.boolean().optional(),
	/**
	 * Font size (in pixels) for the RenCode chat/webview UI.
	 * When unset (or `null`), the webview inherits VS Code's `--vscode-font-size`.
	 */
	chatFontSize: z.number().int().min(8).max(32).nullish(),
	/**
	 * Controls the keyboard behavior for sending messages in the chat input.
	 * - "send": Enter sends message, Shift+Enter creates newline (default)
	 * - "newline": Enter creates newline, Shift+Enter/Ctrl+Enter sends message
	 * @default "send"
	 */
	enterBehavior: z.enum(["send", "newline"]).optional(),
	profileThresholds: z.record(z.string(), z.number()).optional(),
	hasOpenedModeSelector: z.boolean().optional(),
	lastModeExportPath: z.string().optional(),
	lastModeImportPath: z.string().optional(),
	lastSettingsExportPath: z.string().optional(),
	lastTaskExportPath: z.string().optional(),
	lastImageSavePath: z.string().optional(),

	/**
	 * Path to worktree to auto-open after switching workspaces.
	 * Used by the worktree feature to open the RenCode sidebar in a new window.
	 */
	worktreeAutoOpenPath: z.string().optional(),
	/**
	 * Whether to show the worktree selector in the home screen.
	 * @default true
	 */
	showWorktreesInHomeScreen: z.boolean().optional(),
	/**
	 * C7.01 (2026-08-16): Autocompletado inteligente — configuración del modelo.
	 */
	autocompleteSettings: autocompleteSettingsSchema.optional(),

	/**
	 * List of native tool names to globally disable.
	 * Tools in this list will be excluded from prompt generation and rejected at execution time.
	 */
	disabledTools: z.array(toolNamesSchema).optional(),

	/**
	 * C9.01 (2026-08-18): Agent naming — the display name the user gives
	 * to their assistant during onboarding. Injected into the chat status
	 * messages via i18next `defaultVariables` (`{{agentName}}`) and into the
	 * system prompt role definition. When unset/null, the UI and prompt fall
	 * back to `DEFAULT_AGENT_NAME` ("Ren").
	 * `nullish` (not `optional`) so that "reset to default" can persist `null`
	 * (same convention as `chatFontSize`).
	 * @default "Ren" (via DEFAULT_AGENT_NAME)
	 */
	agentName: z.string().max(24).nullish(),
	/**
	 * C19.02 (2026-10-26): Lucide icon name chosen by the user.
	 * Replaces the former `agentEmoji` field. The value is a lowercase
	 * Lucide icon slug (e.g. "bot", "cpu", "zap"). When unset/null, the UI
	 * falls back to `DEFAULT_AGENT_ICON` ("bot").
	 * @default "bot" (via DEFAULT_AGENT_ICON)
	 */
	agentIcon: z.string().max(32).nullish(),
	/**
	 * C9.03 (2026-08-19): Color of the chat visual thread line (hilo conductor).
	 * Limited to curated palette slugs that work in light + dark VS Code themes.
	 * When unset/null, defaults to "navy" (the brand color).
	 * @default "navy" (via DEFAULT_AGENT_COLOR)
	 */
	agentColor: z.enum(AGENT_BORDER_COLORS).nullish(),
	/**
	 * C21.02 (2026-11-02): Motion preset for the chat UI (motion framework).
	 * Controls animation of new rows, micro-pulses, and hover effects.
	 * When unset/null, defaults to "calm" (no animation beyond existing transitions).
	 * @default "calm" (via DEFAULT_CHAT_MOTION)
	 */
	chatMotion: z.enum(CHAT_MOTION_PRESETS).nullish(),
	/**
	 * C39.05 (2026-12-26): Shape of the chat thread line.
	 * @default "plain" (via DEFAULT_CHAT_THREAD_STYLE)
	 */
	chatThreadStyle: z.enum(CHAT_THREAD_STYLES).nullish(),
	// C27.01 (2026-11-11): Modo Lite — preset "ocultar todo el avanzado"
	liteModePreset: z.boolean().optional(),
	// C27.01 (2026-11-11): Modo Lite — overrides de visibilidad por sección (el usuario elige)
	userSectionVisibilityOverrides: z.record(z.string(), z.boolean()).optional(),
})

export type GlobalSettings = z.infer<typeof globalSettingsSchema>

export const GLOBAL_SETTINGS_KEYS = globalSettingsSchema.keyof().options

/**
 * RooCodeSettings
 */

export const rooCodeSettingsSchema = providerSettingsSchema.merge(globalSettingsSchema)

export type RooCodeSettings = GlobalSettings & ProviderSettings

/**
 * SecretState
 */
export const SECRET_STATE_KEYS = [
	"apiKey",
	"openRouterApiKey",
	"awsAccessKey",
	"awsApiKey",
	"awsSecretKey",
	"awsSessionToken",
	"openAiApiKey",
	"ollamaApiKey",
	"geminiApiKey",
	"openAiNativeApiKey",
	"deepSeekApiKey",
	"moonshotApiKey",
	"mistralApiKey",
	"minimaxApiKey",
	"requestyApiKey",
	"unboundApiKey",
	"xaiApiKey",
	"litellmApiKey",
	"codeIndexOpenAiKey",
	"codeIndexQdrantApiKey",
	"codebaseIndexOpenAiCompatibleApiKey",
	"codebaseIndexGeminiApiKey",
	"codebaseIndexMistralApiKey",
	"codebaseIndexVercelAiGatewayApiKey",
	"codebaseIndexOpenRouterApiKey",
	"sambaNovaApiKey",
	"zaiApiKey",
	"fireworksApiKey",
	"friendliApiKey",
	"vercelAiGatewayApiKey",
	"opencodeGoApiKey",
	"basetenApiKey",
] as const

// Global secrets that are part of GlobalSettings (not ProviderSettings)
export const GLOBAL_SECRET_KEYS = [
	"openRouterImageApiKey", // For image generation
] as const

// Type for the actual secret storage keys
type ProviderSecretKey = (typeof SECRET_STATE_KEYS)[number]
type GlobalSecretKey = (typeof GLOBAL_SECRET_KEYS)[number]

// Type representing all secrets that can be stored
export type SecretState = Pick<ProviderSettings, Extract<ProviderSecretKey, keyof ProviderSettings>> & {
	[K in GlobalSecretKey]?: string
}

export const isSecretStateKey = (key: string): key is Keys<SecretState> =>
	SECRET_STATE_KEYS.includes(key as ProviderSecretKey) || GLOBAL_SECRET_KEYS.includes(key as GlobalSecretKey)

/**
 * GlobalState
 */

export type GlobalState = Omit<RooCodeSettings, Keys<SecretState>>

export const GLOBAL_STATE_KEYS = [...GLOBAL_SETTINGS_KEYS, ...PROVIDER_SETTINGS_KEYS].filter(
	(key: Keys<RooCodeSettings>) => !isSecretStateKey(key),
) as Keys<GlobalState>[]

export const isGlobalStateKey = (key: string): key is Keys<GlobalState> =>
	GLOBAL_STATE_KEYS.includes(key as Keys<GlobalState>)
