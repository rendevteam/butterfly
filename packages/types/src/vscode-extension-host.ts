import { z } from "zod"

import type { ContextStrategy, GlobalSettings, RooCodeSettings } from "./global-settings.js"
import type { ProviderSettings, ProviderSettingsEntry } from "./provider-settings.js"
import type { HistoryItem } from "./history.js"
import type { ModeConfig, PromptComponent } from "./mode.js"
import type { Experiments } from "./experiment.js"
import type { ClineMessage, QueuedMessage } from "./message.js"
import type { MarketplaceItem, MarketplaceInstalledMetadata, InstallMarketplaceItemOptions } from "./marketplace.js"
import type { TodoItem } from "./todo.js"
import type { OrganizationAllowList, CloudOrganizationMembership, CloudUserInfo } from "./cloud.js"
import type { SerializedCustomToolDefinition } from "./custom-tool.js"
import type { GitCommit } from "./git.js"
import type { McpServer } from "./mcp.js"
import type { ModelRecord, RouterModels } from "./model.js"
import type { OpenAiCodexRateLimitInfo } from "./providers/openai-codex-rate-limits.js"
import type { SkillMetadata } from "./skills.js"
import type { RuleMetadata } from "./rules.js"
import type { WorktreeIncludeStatus } from "./worktree.js"
import type { ContextActions, ContextBreakdown } from "./context-management.js"

/**
 * ExtensionMessage
 * Extension -> Webview | CLI
 */
export interface ExtensionMessage {
	type:
		| "action"
		| "state"
		| "taskHistoryUpdated"
		| "taskHistoryItemUpdated"
		| "selectedImages"
		| "theme"
		| "workspaceUpdated"
		| "invoke"
		| "messageUpdated"
		| "mcpServers"
		| "enhancedPrompt"
		| "commitSearchResults"
		| "listApiConfig"
		| "routerModels"
		| "zooGatewayCredentialsReady"
		| "openAiModels"
		// C7.01 (2026-08-16): Autocompletado — modelos listados del endpoint configurado
		| "autocompleteModels"
		| "ollamaModels"
		| "lmStudioModels"
		| "vsCodeLmModels"
		| "vsCodeLmApiAvailable"
		| "updatePrompt"
		| "systemPrompt"
		| "autoApprovalEnabled"
		| "updateCustomMode"
		| "deleteCustomMode"
		| "exportModeResult"
		| "importModeResult"
		| "checkRulesDirectoryResult"
		| "deleteCustomModeCheck"
		| "currentCheckpointUpdated"
		| "checkpointInitWarning"
		| "ttsStart"
		| "ttsStop"
		| "fileSearchResults"
		| "toggleApiConfigPin"
		| "acceptInput"
		| "setHistoryPreviewCollapsed"
		| "commandExecutionStatus"
		| "mcpExecutionStatus"
		| "vsCodeSetting"
		| "terminalProfiles"
		| "authenticatedUser"
		| "condenseTaskContextStarted"
		| "condenseTaskContextResponse"
		// C15.01 (2026-10-22): Context Breakdown — response al request del popover
		| "contextBreakdownResponse"
		| "contextActionsResponse"
		// C22.03 (2026-10-29): Prefill — response del test de conexión
		| "prefillTestResponse"
		| "singleRouterModelFetchResponse"
		| "indexingStatusUpdate"
		| "indexCleared"
		| "codebaseIndexConfig"
		| "marketplaceInstallResult"
		| "marketplaceRemoveResult"
		| "marketplaceData"
		| "shareTaskSuccess"
		| "codeIndexSettingsSaved"
		| "codeIndexSecretStatus"
		| "showDeleteMessageDialog"
		| "showEditMessageDialog"
		| "commands"
		| "insertTextIntoTextarea"
		| "dismissedUpsells"
		| "organizationSwitchResult"
		| "interactionRequired"
		// C17.02 (2026-10-25): Parallel assistance — ghost requests approval for a
		// write/exec action (payload: { jobId, askType, description }); and its resolution.
		| "assistanceApproval"
		| "assistanceApprovalResolved"
		// C17.04 (2026-10-25): Parallel assistance — live progress of a background (ghost)
		// task (payload: { jobId, status, task?, profile?, action?, actionsCount?, summary?,
		// actions? }). Drives the live "Asistente en paralelo" card so the user sees every
		// action in real time. `actions` is the full running timeline of performed actions.
		| "assistanceProgress"
		| "customToolsResult"
		| "modes"
		| "taskWithAggregatedCosts"
		| "openAiCodexRateLimits"
		// Worktree response types
		| "worktreeList"
		| "worktreeResult"
		| "worktreeCopyProgress"
		| "branchList"
		| "worktreeDefaults"
		| "worktreeIncludeStatus"
		| "branchWorktreeIncludeResult"
		| "folderSelected"
		| "skills"
		| "rules"
		| "fileContent"
		| "rooHistoryImportProgress"
		// C22.01 (2026-10-28): Prefill progress — porcentaje en vivo del prefill que reporta
		// el llama-server (log local). Payload genérico (no asociado a una tarea): {
		// active, progress, percent, tokens?, tokensPerSecond?, slot?, ts }.
		| "prefillProgress"
		// C32.01 (2026-12-23): Reset — inventario de archivos de configuración que el
		// usuario puede elegir borrar al restablecer (payload: ResetInventory).
		| "resetInventory"
		text?: string
	/** For fileContent: { path, content, error? } */
	fileContent?: { path: string; content: string | null; error?: string }
	payload?: any // eslint-disable-line @typescript-eslint/no-explicit-any
	checkpointWarning?: {
		type: "WAIT_TIMEOUT" | "INIT_TIMEOUT"
		timeout: number
	}
	action?:
		| "chatButtonClicked"
		| "settingsButtonClicked"
		| "historyButtonClicked"
		| "marketplaceButtonClicked"
		| "aboutButtonClicked"
		| "didBecomeVisible"
		| "focusInput"
		| "switchTab"
		| "toggleAutoApprove"
	invoke?: "newChat" | "sendMessage" | "primaryButtonClick" | "secondaryButtonClick" | "setChatBoxMessage"
	/**
	 * Partial state updates are allowed to reduce message size (e.g. omit large fields like taskHistory).
	 * The webview is responsible for merging.
	 */
	state?: Partial<ExtensionState>
	images?: string[]
	filePaths?: string[]
	openedTabs?: Array<{
		label: string
		isActive: boolean
		path?: string
	}>
	clineMessage?: ClineMessage
	routerModels?: RouterModels
	openAiModels?: string[]
	// C7.01 (2026-08-16): Autocompletado — modelos disponibles en el endpoint configurado
	autocompleteModels?: string[]
	// C15.01 (2026-10-22): Context Breakdown — desglose del contexto por categoría
	contextBreakdown?: ContextBreakdown
	/** C38.06: whether truncating or condensing now is worth it (response to getContextActions) */
	contextActions?: ContextActions
	// C22.01 (2026-10-28): Prefill progress — estado en vivo del prefill del llama-server
	prefillProgress?: PrefillProgress
	// C22.03 (2026-10-29): Prefill — resultado del test de conexión
	prefillTestResult?: { success: boolean; message: string; data?: unknown }
	ollamaModels?: ModelRecord
	lmStudioModels?: ModelRecord
	vsCodeLmModels?: { vendor?: string; family?: string; version?: string; id?: string }[]
	mcpServers?: McpServer[]
	commits?: GitCommit[]
	listApiConfig?: ProviderSettingsEntry[]
	mode?: string
	customMode?: ModeConfig
	slug?: string
	success?: boolean
	/** Generic payload for extension messages that use `values` */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	values?: Record<string, any>
	requestId?: string
	promptText?: string
	results?:
		| { path: string; type: "file" | "folder"; label?: string }[]
		| { name: string; description?: string; argumentHint?: string; source: "global" | "project" | "built-in" }[]
	error?: string
	setting?: string
	value?: any // eslint-disable-line @typescript-eslint/no-explicit-any
	/** Sanitized VS Code terminal profile names for the `terminalProfiles` message. */
	profiles?: string[]
	hasContent?: boolean
	items?: MarketplaceItem[]
	marketplaceItems?: MarketplaceItem[]
	marketplaceInstalledMetadata?: MarketplaceInstalledMetadata
	organizationMcps?: MarketplaceItem[]
	tab?: string
	errors?: string[]
	rulesFolderPath?: string
	settings?: any // eslint-disable-line @typescript-eslint/no-explicit-any
	messageTs?: number
	hasCheckpoint?: boolean
	context?: string
	commands?: Command[]
	queuedMessages?: QueuedMessage[]
	list?: string[] // For dismissedUpsells
	tools?: SerializedCustomToolDefinition[] // For customToolsResult
	skills?: SkillMetadata[] // For skills response
	rules?: RuleMetadata[] // For rules response
	modes?: { slug: string; name: string }[] // For modes response
	rooHistoryImportProgress?: {
		status: "starting" | "copying" | "finished" | "failed"
		copiedFileCount: number
		totalFileCount: number
		importedTaskCount: number
		totalTaskCount: number
		currentTaskId?: string
		currentFileName?: string
	}
	aggregatedCosts?: {
		// For taskWithAggregatedCosts response
		totalCost: number
		ownCost: number
		childrenCost: number
	}
	historyItem?: HistoryItem
	taskHistory?: HistoryItem[] // For taskHistoryUpdated: full sorted task history
	/** For taskHistoryItemUpdated: single updated/added history item */
	taskHistoryItem?: HistoryItem
	// Worktree response properties
	worktrees?: Array<{
		path: string
		branch: string
		commitHash: string
		isCurrent: boolean
		isBare: boolean
		isDetached: boolean
		isLocked: boolean
		lockReason?: string
	}>
	isGitRepo?: boolean
	isMultiRoot?: boolean
	isSubfolder?: boolean
	gitRootPath?: string
	worktreeResult?: {
		success: boolean
		message: string
		worktree?: {
			path: string
			branch: string
			commitHash: string
			isCurrent: boolean
			isBare: boolean
			isDetached: boolean
			isLocked: boolean
			lockReason?: string
		}
	}
	localBranches?: string[]
	remoteBranches?: string[]
	currentBranch?: string
	suggestedBranch?: string
	suggestedPath?: string
	worktreeIncludeExists?: boolean
	worktreeIncludeStatus?: WorktreeIncludeStatus
	hasGitignore?: boolean
	gitignoreContent?: string
	// branchWorktreeIncludeResult
	branch?: string
	hasWorktreeInclude?: boolean
	// worktreeCopyProgress (size-based)
	copyProgressBytesCopied?: number
	copyProgressTotalBytes?: number
	copyProgressItemName?: string
	// folderSelected
	path?: string
}

export interface OpenAiCodexRateLimitsMessage {
	type: "openAiCodexRateLimits"
	values?: OpenAiCodexRateLimitInfo
	error?: string
}

export type ExtensionState = Pick<
	GlobalSettings,
	| "currentApiConfigName"
	| "listApiConfigMeta"
	| "pinnedApiConfigs"
	| "customInstructions"
	| "dismissedUpsells"
	| "autoApprovalEnabled"
	| "alwaysAllowReadOnly"
	| "alwaysAllowReadOnlyOutsideWorkspace"
	| "alwaysAllowWrite"
	| "alwaysAllowWriteOutsideWorkspace"
	| "alwaysAllowWriteProtected"
	| "alwaysAllowMcp"
	| "alwaysAllowModeSwitch"
	| "alwaysAllowSubtasks"
	| "alwaysAllowFollowupQuestions"
	| "alwaysAllowExecute"
	// C4.01 (2026-08-11): Auto-approval for search_web
	| "alwaysAllowSearchWeb"
	| "followupAutoApproveTimeoutMs"
	| "allowedCommands"
	| "deniedCommands"
	| "allowedMaxRequests"
	| "allowedMaxCost"
	| "ttsEnabled"
	| "ttsSpeed"
	| "soundEnabled"
	| "soundVolume"
	| "terminalOutputPreviewSize"
	| "terminalShellIntegrationTimeout"
	| "terminalShellIntegrationDisabled"
	| "terminalCommandDelay"
	| "terminalPowershellCounter"
	| "terminalZshClearEolMark"
	| "terminalZshOhMy"
	| "terminalZshP10k"
	| "terminalZdotdir"
	| "terminalProfile"
	| "execaShellPath"
	| "diagnosticsEnabled"
	| "autoCloseZooOpenedFiles"
	| "autoCloseZooOpenedFilesAfterUserEdited"
	| "autoCloseZooOpenedNewFiles"
	| "language"
	| "modeApiConfigs"
	| "customModePrompts"
	| "customSupportPrompts"
	| "enhancementApiConfigId"
	| "customCondensingPrompt"
	| "codebaseIndexConfig"
	| "codebaseIndexModels"
	| "profileThresholds"
	| "includeDiagnosticMessages"
	| "maxDiagnosticMessages"
	| "imageGenerationProvider"
	| "openRouterImageGenerationSelectedModel"
	| "includeTaskHistoryInEnhance"
	| "reasoningBlockCollapsed"
	| "chatFontSize"
	// Iteration 17 (2026-07-10): Auto-open files in editor tabs
	| "autoOpenFiles"
	| "enterBehavior"
	| "includeCurrentTime"
	| "includeCurrentCost"
	| "maxGitStatusFiles"
	| "requestDelaySeconds"
	| "showWorktreesInHomeScreen"
	| "disabledTools"
	// C7.01 (2026-08-16): Autocompletado inteligente — configuración del modelo
	| "autocompleteSettings"
	// C9.01 (2026-08-18): Agent naming — identidad personalizada del asistente
	// C19.02 (2026-10-26): agentEmoji → agentIcon (Lucide)
	| "agentName"
	| "agentIcon"
	// C9.03 (2026-08-19): Color del hilo conductor
	| "agentColor"
	// C21.02 (2026-11-02): Motion preset (motion framework)
	| "chatMotion"
	// C39.05 (2026-12-26): Forma del hilo conductor
	| "chatThreadStyle"
	// Búsqueda Web (2026-10-10): motor SearXNG configurable
	| "searxngUrl"
	// Voz (2026-10-11): endpoint Whisper para entrada por voz
	| "whisperUrl"
	// C22.02 (2026-10-29): Servicio prefill-monitor (URL HTTP + API key)
	| "prefillServiceUrl"
	| "prefillServiceApiKey"
	// C22.04 (2026-10-29): Polling interval del monitor de prefill
	| "prefillPollMs"
	// groupByToolCalls (2026-10-19): Agrupar tool calls en el chat
	| "groupByToolCalls"
	// C16.01 (2026-10-24): Context Budget Awareness
	| "contextBudget"
	| "contextStrategy"
	| "truncateKeepMode"
	| "truncateKeepPercent"
	// C17.01 (2026-10-25): Asistencia en paralelo (delegación a modelo secundario)
	| "assistance"
	// C20.01 (2026-10-27): Dynamic Summary (resumen dinámico progresivo)
	| "buildSummary"
	// C25.01 (2026-11-07): Agent Evolution (mejoras duraderas al system prompt)
	| "promptEvolution"
	// C27.01 (2026-11-11): Modo Lite — preset + overrides de visibilidad por sección
	| "liteModePreset"
	| "userSectionVisibilityOverrides"
	> & {
	lockApiConfigAcrossModes?: boolean
	version: string
	clineMessages: ClineMessage[]
	currentTaskId?: string
	currentTaskItem?: HistoryItem
	currentTaskTodos?: TodoItem[] // Initial todos for the current task
	apiConfiguration: ProviderSettings
	uriScheme?: string
	// C9.05 (2026-08-21): Announcement feature disabled (replaced by CHANGELOG.md)
	// shouldShowAnnouncement: boolean
	shouldShowAnnouncement?: boolean

	taskHistory: HistoryItem[]

	writeDelayMs: number
	diffFuzzyThreshold: number

	enableCheckpoints: boolean
	checkpointTimeout: number // Timeout for checkpoint initialization in seconds (default: 15)
	maxOpenTabsContext: number // Maximum number of VSCode open tabs to include in context (0-500)
	maxWorkspaceFiles: number // Maximum number of files to include in current working directory details (0-500)
	showRooIgnoredFiles: boolean // Whether to show .rooignore'd files in listings
	enableSubfolderRules: boolean // Whether to load rules from subdirectories
	maxReadFileLine?: number // Maximum line limit for read_file tool (-1 for default)
	maxImageFileSize: number // Maximum size of image files to process in MB
	maxTotalImageSize: number // Maximum total size for all images in a single read operation in MB

	experiments: Experiments // Map of experiment IDs to their enabled state

	mcpEnabled: boolean

	mode: string
	customModes: ModeConfig[]
	toolRequirements?: Record<string, boolean> // Map of tool names to their requirements (e.g. {"apply_diff": true})

	cwd?: string // Current working directory

	renderContext: "sidebar" | "editor"
	settingsImportedAt?: number
	historyPreviewCollapsed?: boolean

	autoCondenseContext: boolean
	autoCondenseContextPercent: number
	marketplaceItems?: MarketplaceItem[]
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	marketplaceInstalledMetadata?: { project: Record<string, any>; global: Record<string, any> }
	// C11.02: Cloud removed — these fields are optional; webview uses safe defaults.
	cloudUserInfo?: CloudUserInfo | null
	cloudIsAuthenticated?: boolean
	cloudOrganizations?: CloudOrganizationMembership[]
	sharingEnabled?: boolean
	publicSharingEnabled?: boolean
	organizationAllowList?: OrganizationAllowList
	organizationSettingsVersion?: number
	profileThresholds: Record<string, number>
	hasOpenedModeSelector: boolean
	openRouterImageApiKey?: string
	messageQueue?: QueuedMessage[]
	lastShownAnnouncementId?: string
	apiModelId?: string
	mcpServers?: McpServer[]
	mdmCompliant?: boolean
	taskSyncEnabled: boolean
	openAiCodexIsAuthenticated?: boolean
	zooCodeIsAuthenticated?: boolean
	zooCodeUserName?: string
	zooCodeUserEmail?: string
	zooCodeUserImage?: string
	zooCodeBaseUrl?: string
	deviceName?: string
	debug?: boolean

	/**
	 * Platform info for conditional feature support (e.g. semble binary availability).
	 */
	platform?: string
	arch?: string

	/**
	 * Monotonically increasing sequence number for clineMessages state pushes.
	 * When present, the frontend should only apply clineMessages from a state push
	 * if its seq is greater than the last applied seq. This prevents stale state
	 * (captured during async getStateToPostToWebview) from overwriting newer messages.
	 */
	clineMessagesSeq?: number
}

export interface Command {
	name: string
	source: "global" | "project" | "built-in"
	filePath?: string
	description?: string
	argumentHint?: string
}

/**
 * WebviewMessage
 * Webview | CLI -> Extension
 */

export type ClineAskResponse = "yesButtonClicked" | "noButtonClicked" | "messageResponse" | "objectResponse"

export type AudioType = "notification" | "celebration" | "progress_loop"

export interface UpdateTodoListPayload {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	todos: any[]
}

export type EditQueuedMessagePayload = Pick<QueuedMessage, "id" | "text" | "images">

export interface WebviewMessage {
	type:
		| "updateTodoList"
		| "deleteMultipleTasksWithIds"
		| "currentApiConfigName"
		| "saveApiConfiguration"
		| "upsertApiConfiguration"
		| "deleteApiConfiguration"
		| "loadApiConfiguration"
		| "loadApiConfigurationById"
		| "renameApiConfiguration"
		| "getListApiConfiguration"
		| "customInstructions"
		| "webviewDidLaunch"
		| "newTask"
		| "askResponse"
		// C17.02 (2026-10-25): Parallel assistance — user resolves a ghost's write/exec
		// approval (payload: { jobId, response, text? }).
		| "assistanceApprovalResponse"
		// C17.05 (2026-10-25): Parallel assistance — control a background (ghost) task:
		// "stop" (Stop & Capture: stop and return whatever it has so far, as-is) or
		// "abort" (aggressively kill, no partial capture). `text` carries the jobId.
		| "assistanceControl"
		| "terminalOperation"
		| "clearTask"
		| "didShowAnnouncement"
		| "selectImages"
		| "exportCurrentTask"
		| "shareCurrentTask"
		| "showTaskWithId"
		| "toggleFavorite"
		| "setTaskTitle"
		| "deleteTaskWithId"
		| "exportTaskWithId"
		// C20.01 (2026-10-27): Open the dynamic summary artifact for a task in the editor
		| "openSummary"
		// C25.01 (2026-11-07): Agent Evolution — manage the user-approved prompt entries
		| "promptEvolutionApprove"
		| "promptEvolutionReject"
		| "promptEvolutionAdd"
		| "promptEvolutionRemove"
		| "promptEvolutionClear"
		| "importSettings"
		| "exportSettings"
		| "resetState"
		// C32.01 (2026-12-23): Reset — pide el inventario de archivos borrables.
		| "requestResetInventory"
		| "flushRouterModels"
		| "requestRouterModels"
		| "requestOpenAiModels"
		// C7.01 (2026-08-16): Autocompletado — pedir listado de modelos
		| "requestAutocompleteModels"
		| "requestOllamaModels"
		| "requestLmStudioModels"
		| "requestRooModels"
		| "requestVsCodeLmModels"
		| "openImage"
		| "saveImage"
		| "openFile"
		| "readFileContent"
		| "openMention"
		| "cancelTask"
		| "cancelAutoApproval"
		| "updateVSCodeSetting"
		| "getVSCodeSetting"
		| "vsCodeSetting"
		| "requestTerminalProfiles"
		| "openTerminalProfilePicker"
		| "updateCondensingPrompt"
		| "playSound"
		| "playTts"
		| "stopTts"
		| "ttsEnabled"
		| "ttsSpeed"
		| "openKeyboardShortcuts"
		| "openMcpSettings"
		| "openProjectMcpSettings"
		| "restartMcpServer"
		| "refreshAllMcpServers"
		| "toggleToolAlwaysAllow"
		| "toggleToolEnabledForPrompt"
		| "toggleMcpServer"
		| "updateMcpTimeout"
		| "enhancePrompt"
		| "enhancedPrompt"
		| "draggedImages"
		| "deleteMessage"
		| "deleteMessageConfirm"
		| "submitEditedMessage"
		| "editMessageConfirm"
		| "taskSyncEnabled"
		| "searchCommits"
		| "setApiConfigPassword"
		| "mode"
		| "updatePrompt"
		| "getSystemPrompt"
		| "copySystemPrompt"
		| "systemPrompt"
		| "enhancementApiConfigId"
		| "autoApprovalEnabled"
		| "updateCustomMode"
		| "deleteCustomMode"
		| "setopenAiCustomModelInfo"
		| "openCustomModesSettings"
		| "checkpointDiff"
		| "checkpointRestore"
		| "completionCheckpointDiff"
		| "completionCheckpointRestore"
		| "deleteMcpServer"
		| "codebaseIndexEnabled"
		| "searchFiles"
		| "toggleApiConfigPin"
		| "hasOpenedModeSelector"
		| "lockApiConfigAcrossModes"
		| "openAiCodexSignIn"
		| "openAiCodexSignOut"
		| "zooCodeSignOut"
		| "switchOrganization"
		| "condenseTaskContextRequest"
		// C15.01 (2026-10-22): Context Breakdown — request desde el popover
		| "getContextBreakdown"
		| "getContextActions"
		// C22.03 (2026-10-29): Prefill — test connection desde Settings
		| "testPrefillConnection"
		| "requestIndexingStatus"
		| "startIndexing"
		| "stopIndexing"
		| "clearIndexData"
		| "indexingStatusUpdate"
		| "indexCleared"
		| "toggleWorkspaceIndexing"
		| "setAutoEnableDefault"
		| "focusPanelRequest"
		| "openExternal"
		| "filterMarketplaceItems"
		| "marketplaceButtonClicked"
		| "installMarketplaceItem"
		| "installMarketplaceItemWithParameters"
		| "cancelMarketplaceInstall"
		| "switchTab"
		| "exportMode"
		| "exportModeResult"
		| "importMode"
		| "importModeResult"
		| "checkRulesDirectory"
		| "checkRulesDirectoryResult"
		| "saveCodeIndexSettingsAtomic"
		| "requestCodeIndexSecretStatus"
		| "requestCommands"
		| "openCommandFile"
		| "deleteCommand"
		| "createCommand"
		| "insertTextIntoTextarea"
		| "imageGenerationSettings"
		| "queueMessage"
		| "removeQueuedMessage"
		| "editQueuedMessage"
		| "dismissUpsell"
		| "getDismissedUpsells"
		| "openMarkdownPreview"
		| "updateSettings"
		| "allowedCommands"
		| "getTaskWithAggregatedCosts"
		| "deniedCommands"
		| "openDebugApiHistory"
		| "openDebugUiHistory"
		| "downloadErrorDiagnostics"
		| "requestOpenAiCodexRateLimits"
		| "refreshCustomTools"
		| "requestModes"
		| "switchMode"
		| "debugSetting"
		// Worktree messages
		| "listWorktrees"
		| "createWorktree"
		| "deleteWorktree"
		| "switchWorktree"
		| "getAvailableBranches"
		| "getWorktreeDefaults"
		| "getWorktreeIncludeStatus"
		| "checkBranchWorktreeInclude"
		| "createWorktreeInclude"
		| "checkoutBranch"
		| "browseForWorktreePath"
		// Marketplace messages
		| "showMdmAuthRequiredNotification"
		| "fetchMarketplaceData"
		| "removeInstalledMarketplaceItem"
		| "marketplaceInstallResult"
		| "shareTaskSuccess"
		| "importRooHistory"
		// Skills messages
		| "requestSkills"
		| "createSkill"
		| "deleteSkill"
		| "moveSkill"
		| "updateSkillModes"
		| "openSkillFile"
		// Rules messages
		| "requestRules"
		| "createRule"
		| "deleteRule"
		| "openRuleFile"
		| "openRulesDirectory"
	text?: string
	taskId?: string
	editedMessageContent?: string
	tab?: "settings" | "history" | "mcp" | "modes" | "chat" | "marketplace"
	disabled?: boolean
	context?: string
	dataUri?: string
	askResponse?: ClineAskResponse
	apiConfiguration?: ProviderSettings
	images?: string[]
	bool?: boolean
	value?: number
	stepIndex?: number
	isLaunchAction?: boolean
	forceShow?: boolean
	commands?: string[]
	audioType?: AudioType
	serverName?: string
	toolName?: string
	alwaysAllow?: boolean
	isEnabled?: boolean
	mode?: string
	promptMode?: string | "enhance"
	customPrompt?: PromptComponent
	dataUrls?: string[]
	/** Generic payload for webview messages that use `values` */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	values?: Record<string, any>
	query?: string
	setting?: string
	slug?: string
	modeConfig?: ModeConfig
	timeout?: number
	payload?: WebViewMessagePayload
	source?: "global" | "project"
	skillName?: string // For skill operations (createSkill, deleteSkill, moveSkill, openSkillFile)
	/** @deprecated Use skillModeSlugs instead */
	skillMode?: string // For skill operations (current mode restriction)
	/** @deprecated Use newSkillModeSlugs instead */
	newSkillMode?: string // For moveSkill (target mode)
	skillDescription?: string // For createSkill (skill description)
	/** Mode slugs for skill operations. undefined/empty = any mode */
	skillModeSlugs?: string[] // For skill operations (mode restrictions)
	/** Target mode slugs for updateSkillModes */
	newSkillModeSlugs?: string[] // For updateSkillModes (new mode restrictions)
	requestId?: string
	ids?: string[]
	terminalOperation?: "continue" | "abort"
	messageTs?: number
	/** For condenseTaskContextRequest. Without it, the strategy chosen in Settings is used. */
	contextStrategy?: ContextStrategy
	restoreCheckpoint?: boolean
	historyPreviewCollapsed?: boolean
	filters?: { type?: string; search?: string; tags?: string[] }
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	settings?: any
	url?: string // For openExternal
	mpItem?: MarketplaceItem
	mpInstallOptions?: InstallMarketplaceItemOptions
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	config?: Record<string, any> // Add config to the payload
	hasContent?: boolean // For checkRulesDirectoryResult
	checkOnly?: boolean // For deleteCustomMode check
	upsellId?: string // For dismissUpsell
	list?: string[] // For dismissedUpsells response
	organizationId?: string | null // For organization switching
	useProviderSignup?: boolean // For rooCloudSignIn to use provider signup flow
	codeIndexSettings?: {
		// Global state settings
		codebaseIndexEnabled: boolean
		codebaseIndexQdrantUrl: string
		codebaseIndexEmbedderProvider:
			| "openai"
			| "ollama"
			| "openai-compatible"
			| "gemini"
			| "mistral"
			| "vercel-ai-gateway"
			| "bedrock"
			| "openrouter"
			| "semble"
		codebaseIndexEmbedderBaseUrl?: string
		codebaseIndexEmbedderModelId: string
		codebaseIndexEmbedderModelDimension?: number // Generic dimension for all providers
		codebaseIndexOpenAiCompatibleBaseUrl?: string
		codebaseIndexBedrockRegion?: string
		codebaseIndexBedrockProfile?: string
		codebaseIndexSearchMaxResults?: number
		codebaseIndexSearchMinScore?: number
		codebaseIndexOpenRouterSpecificProvider?: string // OpenRouter provider routing

		// Secret settings
		codeIndexOpenAiKey?: string
		codeIndexQdrantApiKey?: string
		codebaseIndexOpenAiCompatibleApiKey?: string
		codebaseIndexGeminiApiKey?: string
		codebaseIndexMistralApiKey?: string
		codebaseIndexVercelAiGatewayApiKey?: string
		codebaseIndexOpenRouterApiKey?: string
	}
	updatedSettings?: RooCodeSettings
	/** Task configuration applied via `createTask()`. */
	taskConfiguration?: RooCodeSettings
	// Worktree properties
	worktreePath?: string
	worktreeBranch?: string
	worktreeBaseBranch?: string
	worktreeCreateNewBranch?: boolean
	worktreeForce?: boolean
	worktreeNewWindow?: boolean
	worktreeIncludeContent?: string
}

export interface RequestOpenAiCodexRateLimitsMessage {
	type: "requestOpenAiCodexRateLimits"
}

export const checkoutDiffPayloadSchema = z.object({
	ts: z.number().optional(),
	previousCommitHash: z.string().optional(),
	commitHash: z.string(),
	mode: z.enum(["full", "checkpoint", "from-init", "to-current"]),
})

export type CheckpointDiffPayload = z.infer<typeof checkoutDiffPayloadSchema>

export const checkoutRestorePayloadSchema = z.object({
	ts: z.number(),
	commitHash: z.string(),
	mode: z.enum(["preview", "restore"]),
})

export type CheckpointRestorePayload = z.infer<typeof checkoutRestorePayloadSchema>

export interface IndexingStatusPayload {
	state: "Standby" | "Indexing" | "Indexed" | "Error" | "Stopping"
	message: string
}

export interface IndexClearedPayload {
	success: boolean
	error?: string
}

export type WebViewMessagePayload =
	| CheckpointDiffPayload
	| CheckpointRestorePayload
	| IndexingStatusPayload
	| IndexClearedPayload
	| UpdateTodoListPayload
	| EditQueuedMessagePayload
	| { item: MarketplaceItem; parameters?: Record<string, string> }
	// C17.05 (2026-10-25): control a background (ghost) assistance task. `jobId` is carried
	// in the message `text` field (consistent with assistanceApprovalResponse).
	| { mode: "stop" | "abort" }
	// C25.01 (2026-11-07): Agent Evolution — approve/remove a durable directive entry.
	| { section: string; title: string; instruction: string; rationale: string }
	// C32.01 (2026-12-23): Reset — categorías de archivos a borrar y modo de borrado.
	| ResetStateOptions

/**
 * C32.01 (2026-12-23): Reset desde 0.
 * Categorías de configuración basada en archivos (solo globales) que el usuario
 * puede elegir borrar al restablecer. Ajustes, perfiles y modos se borran siempre.
 */
export const resetCategories = ["commands", "skills", "rules", "summaries", "mcp", "taskHistory"] as const

export type ResetCategory = (typeof resetCategories)[number]

export interface ResetInventoryEntry {
	category: ResetCategory
	/** Rutas absolutas que existen y se borrarían. */
	paths: string[]
	/** Cantidad de elementos (archivos, carpetas o tareas). */
	count: number
}

export interface ResetInventory {
	entries: ResetInventoryEntry[]
}

export interface ResetStateOptions {
	categories: ResetCategory[]
	/** true = papelera del sistema; false = borrado definitivo. */
	useTrash: boolean
}

export interface IndexingStatus {
	systemStatus: string
	message?: string
	processedItems: number
	totalItems: number
	currentItemUnit?: string
	workspacePath?: string
	workspaceEnabled?: boolean
	autoEnableDefault?: boolean
}

export interface IndexingStatusUpdateMessage {
	type: "indexingStatusUpdate"
	values: IndexingStatus
}

// C22.01 (2026-10-28): Prefill progress — estado en vivo del prefill del llama-server,
// extraído del log local (líneas "prompt processing ... progress = X"). Es genérico:
// no se asocia a una tarea concreta, refleja el último prefill observado.
export interface PrefillProgress {
	/** true si hay un prefill en curso (progress < 1.00); false si está inactivo */
	active: boolean
	/** progreso 0..1 del prefill (0.99 → 99 %) */
	progress: number
	/** porcentaje entero 0..100 (convención de display) */
	percent: number
	/** tokens del prompt ya procesados (si el log lo reporta) */
	tokens?: number
	/** velocidad de prefill en tokens/s (si el log la reporta) */
	tokensPerSecond?: number
	/** id del slot que lo reporta */
	slot?: number
	/** timestamp (ms) del último parseo */
	ts: number
	// C23.01 (2026-10-29): TPS persistentes del último task completado
	/** TPS de prefill del último prompt completado (prompt eval time). Persistente hasta el siguiente task. */
	prefillTps?: number
	/** TPS de inferencia del último sampling completado (eval time). Persistente hasta el siguiente task. */
	inferenceTps?: number
}

export interface LanguageModelChatSelector {
	vendor?: string
	family?: string
	version?: string
	id?: string
}

export interface ClineSayTool {
	tool:
		| "editedExistingFile"
		| "appliedDiff"
		| "newFileCreated"
		| "codebaseSearch"
		| "searchWeb"
		// C6.01 (2026-08-15): fetch_url visual feedback
		| "fetchUrl"
		| "readFile"
		| "readCommandOutput"
		| "listFilesTopLevel"
		| "listFilesRecursive"
		| "searchFiles"
		| "switchMode"
		| "newTask"
		| "finishTask"
		| "generateImage"
		| "imageGenerated"
		| "runSlashCommand"
		| "updateTodoList"
		| "skill"
	path?: string
	// For readCommandOutput
	readStart?: number
	readEnd?: number
	totalBytes?: number
	searchPattern?: string
	matchCount?: number
	diff?: string
	content?: string
	// Original file content before first edit (for merged diff display in FileChangesPanel)
	originalContent?: string
	// Unified diff statistics computed by the extension
	diffStats?: { added: number; removed: number }
	regex?: string
	filePattern?: string
	mode?: string
	reason?: string
	isOutsideWorkspace?: boolean
	isProtected?: boolean
	additionalFileCount?: number // Number of additional files in the same read_file request
	lineNumber?: number
	startLine?: number // Starting line for read_file operations (for navigation on click)
	query?: string
	// C6.01 (2026-08-15): fetch_url
	url?: string
	batchFiles?: Array<{
		path: string
		lineSnippet: string
		isOutsideWorkspace?: boolean
		key: string
		content?: string
	}>
	batchDiffs?: Array<{
		path: string
		changeCount: number
		key: string
		content: string
		// Per-file unified diff statistics computed by the extension
		diffStats?: { added: number; removed: number }
		diffs?: Array<{
			content: string
			startLine?: number
		}>
	}>
	batchDirs?: Array<{
		path: string
		recursive: boolean
		isOutsideWorkspace?: boolean
		key: string
	}>
	question?: string
	imageData?: string // Base64 encoded image data for generated images
	// Properties for runSlashCommand tool
	command?: string
	args?: string
	source?: string
	description?: string
	// Properties for skill tool
	skill?: string
	// C4.03 (2026-08-12): Visual search results (UI only, not sent to model)
	searchResults?: Array<{
		title: string
		domain: string
		snippet: string
		engine: string
		url: string
	}>
}

export interface ClineAskUseMcpServer {
	serverName: string
	type: "use_mcp_tool" | "access_mcp_resource"
	toolName?: string
	arguments?: string
	uri?: string
	response?: string
}

export interface ClineApiReqInfo {
	request?: string
	tokensIn?: number
	tokensOut?: number
	cacheWrites?: number
	cacheReads?: number
	cost?: number
	cancelReason?: ClineApiReqCancelReason
	streamingFailedMessage?: string
	apiProtocol?: "anthropic" | "openai"
}

export type ClineApiReqCancelReason = "streaming_failed" | "user_cancelled"

