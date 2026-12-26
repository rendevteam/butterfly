import React, {
	forwardRef,
	memo,
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react"
import { AlertTriangle, ArrowLeft, LucideIcon } from "lucide-react"
// (2026-10-26): los iconos de las secciones viven en sectionIcons.ts (fuente
// compartida entre el sidebar y los títulos de pestaña).

import {
	type ProviderSettings,
	type ExperimentId,
	DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES,
	DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES_AFTER_USER_EDITED,
	DEFAULT_AUTO_CLOSE_ZOO_OPENED_NEW_FILES,
	DEFAULT_CHECKPOINT_TIMEOUT_SECONDS,
	ImageGenerationProvider,
} from "@ren-code/types"

import { vscode } from "@src/utils/vscode"
import { useAccentPreview, useThreadStylePreview } from "@src/utils/accentColor"
import { cn } from "@src/lib/utils"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { ExtensionStateContextType, useExtensionState } from "@src/context/ExtensionStateContext"
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogCancel,
	AlertDialogAction,
	AlertDialogHeader,
	AlertDialogFooter,
	Button,
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
	StandardTooltip,
} from "@src/components/ui"

import { Tab, TabContent, TabHeader, TabList, TabTrigger } from "../common/Tab"
import { sectionNames } from "./sectionCatalog"
import type { SectionName } from "./sectionCatalog"
import { SetCachedStateField, SetExperimentEnabled } from "./types"
import { SectionHeader } from "./SectionHeader"
import { sectionIcons } from "./sectionIcons"
// C27.01 (2026-11-11): Modo Lite — catálogo exhaustivo + egress
import { SECTION_ADVANCED_CATALOG } from "./sectionCatalog"
import { SectionVisibilityControl } from "./SectionVisibilityControl"
import ApiConfigManager from "./ApiConfigManager"
import ApiOptions from "./ApiOptions"
import { AutoApproveSettings } from "./AutoApproveSettings"
import { CheckpointSettings } from "./CheckpointSettings"
import { NotificationSettings } from "./NotificationSettings"
import { ContextManagementSettings } from "./ContextManagementSettings"
import { DynamicSummarySettings } from "./DynamicSummarySettings"
// C25.01 (2026-11-07): Agent Evolution (mejoras duraderas al system prompt)
import { PromptEvolutionSettings } from "./PromptEvolutionSettings"
import { AutocompleteSettings } from "./AutocompleteSettings"
import { TerminalSettings } from "./TerminalSettings"
import { ExperimentalSettings } from "./ExperimentalSettings"
// Búsqueda Web (2026-10-10): motor SearXNG configurable
import { WebSearchSettings } from "./WebSearchSettings"
// C17.01 (2026-10-25): Asistencia en paralelo (delegación a modelo secundario)
import { AssistanceSettings } from "./AssistanceSettings"
// Voz (2026-10-11): entrada por voz vía Whisper
import { VoiceSettings } from "./VoiceSettings"
// C22.02 (2026-10-29): Prefill monitor
import { PrefillSettings } from "./PrefillSettings"
import { LanguageSettings } from "./LanguageSettings"
import { About } from "./About"
import { Section } from "./Section"
import PromptsSettings from "./PromptsSettings"
import { SlashCommandsSettings } from "./SlashCommandsSettings"
import { SkillsSettings } from "./SkillsSettings"
import { RulesSettings } from "./RulesSettings"
import { UISettings } from "./UISettings"
// C9.02 (2026-08-18): Personalización — nombre/emoji del agente
import { PersonalizationSettings } from "./PersonalizationSettings"
import ModesView from "../modes/ModesView"
import McpView from "../mcp/McpView"
import { WorktreesView } from "../worktrees/WorktreesView"
import { SettingsSearch } from "./SettingsSearch"
import { useSearchIndexRegistry, SearchIndexProvider } from "./useSettingsSearch"

export const settingsTabsContainer = "flex flex-1 overflow-hidden [&.narrow_.tab-label]:hidden"
export const settingsTabList =
	"w-48 data-[compact=true]:w-12 flex-shrink-0 flex flex-1 flex-col overflow-y-auto overflow-x-hidden border-r border-vscode-sideBar-background"
export const settingsTabTrigger =
	"whitespace-nowrap overflow-hidden min-w-0 h-12 px-4 py-3 box-border flex items-center border-l-2 border-transparent text-vscode-foreground opacity-70 hover:bg-vscode-list-hoverBackground data-[compact=true]:w-full data-[compact=true]:justify-center data-[compact=true]:py-4 data-[compact=true]:pl-0 data-[compact=true]:pr-0.5"
// Iteration 11 (2026-07-10): Active tab border color is applied via inline style in JSX
export const settingsTabTriggerActive = "opacity-100 bg-vscode-list-activeSelectionBackground"

export interface SettingsViewRef {
	checkUnsaveChanges: (then: () => void) => void
}

// C27.01 (2026-11-11): Modo Lite — sectionNames + SectionName viven en sectionCatalog.ts
// (fuente canónica compartida con SECTION_ADVANCED_CATALOG). Re-exportados aquí
// para compatibilidad con los importadores existentes.
export { sectionNames } from "./sectionCatalog"
export type { SectionName } from "./sectionCatalog"

type SettingsViewProps = {
	onDone: () => void
	targetSection?: string
}

const SettingsView = forwardRef<SettingsViewRef, SettingsViewProps>(({ onDone, targetSection }, ref) => {
	const { t } = useAppTranslation()

	const extensionState = useExtensionState()
	const { currentApiConfigName, listApiConfigMeta, uriScheme, settingsImportedAt } = extensionState
	const [isDiscardDialogShow, setDiscardDialogShow] = useState(false)
	const [isChangeDetected, setChangeDetected] = useState(false)
	const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
	// C27.01 (2026-11-11): Modo Lite — validar targetSection contra la visibilidad efectiva
	const [activeTab, setActiveTab] = useState<SectionName>(() => {
		const overrides = extensionState.userSectionVisibilityOverrides ?? {}
		const preset = extensionState.liteModePreset ?? false
		const isVisible = (s: SectionName) => overrides[s] ?? (preset ? !SECTION_ADVANCED_CATALOG[s] : true)
		if (
			targetSection &&
			sectionNames.includes(targetSection as SectionName) &&
			isVisible(targetSection as SectionName)
		) {
			return targetSection as SectionName
		}
		return "providers"
	})

	const scrollPositions = useRef<Record<SectionName, number>>(
		Object.fromEntries(sectionNames.map((s) => [s, 0])) as Record<SectionName, number>,
	)
	const contentRef = useRef<HTMLDivElement | null>(null)

	const prevApiConfigName = useRef(currentApiConfigName)
	const handledSettingsImportedAt = useRef<number | undefined>(undefined)
	const confirmDialogHandler = useRef<() => void>()

	const [cachedState, setCachedState] = useState(() => extensionState)
	useAccentPreview(cachedState.agentColor, extensionState.agentColor)
	useThreadStylePreview(cachedState.chatThreadStyle, extensionState.chatThreadStyle)

	const {
		alwaysAllowReadOnly,
		alwaysAllowReadOnlyOutsideWorkspace,
		allowedCommands,
		deniedCommands,
		allowedMaxRequests,
		allowedMaxCost,
		language,
		alwaysAllowExecute,
		alwaysAllowMcp,
		alwaysAllowModeSwitch,
		alwaysAllowSubtasks,
		alwaysAllowWrite,
		alwaysAllowWriteOutsideWorkspace,
		alwaysAllowWriteProtected,
		autoCondenseContext,
		autoCondenseContextPercent,
		enableCheckpoints,
		checkpointTimeout,
		experiments,
		maxOpenTabsContext,
		maxWorkspaceFiles,
		mcpEnabled,
		soundEnabled,
		ttsEnabled,
		ttsSpeed,
		soundVolume,
		terminalOutputPreviewSize,
		terminalShellIntegrationTimeout,
		terminalShellIntegrationDisabled, // Added from upstream
		terminalCommandDelay,
		terminalPowershellCounter,
		terminalZshClearEolMark,
		terminalZshOhMy,
		terminalZshP10k,
		terminalZdotdir,
		terminalProfile,
		writeDelayMs,
		diffFuzzyThreshold,
		showRooIgnoredFiles,
		enableSubfolderRules,
		maxImageFileSize,
		maxTotalImageSize,
		customSupportPrompts,
		profileThresholds,
		alwaysAllowFollowupQuestions,
		// C4.01 (2026-08-11): Auto-approval for search_web
		alwaysAllowSearchWeb,
		followupAutoApproveTimeoutMs,
		includeDiagnosticMessages,
		maxDiagnosticMessages,
		includeTaskHistoryInEnhance,
		imageGenerationProvider,
		openRouterImageApiKey,
		openRouterImageGenerationSelectedModel,
		reasoningBlockCollapsed,
		groupByToolCalls,
		// C16.01 (2026-10-24): Context Budget Awareness
		contextBudget,
		contextStrategy,
		truncateKeepMode,
		truncateKeepPercent,
		// C20.01 (2026-10-27): Dynamic Summary
		buildSummary,
		// C25.01 (2026-11-07): Agent Evolution
		promptEvolution,
		chatFontSize,
		enterBehavior,
		// C9.02 (2026-08-18): Personalización — nombre/icono del agente
		// C19.02 (2026-10-26): agentEmoji → agentIcon
		agentName,
		agentIcon,
		// C9.03 (2026-08-19): Color del hilo conductor
		agentColor,
		// C21.02 (2026-11-02): Motion preset
		chatMotion,
		chatThreadStyle,
		// Búsqueda Web (2026-10-10): motor SearXNG configurable
		searxngUrl,
		// C17.01 (2026-10-25): Asistencia en paralelo
		assistance,
		// Voz (2026-10-11): endpoint Whisper
		whisperUrl,
		// C22.02 (2026-10-29): Prefill monitor
		prefillServiceUrl,
		prefillServiceApiKey,
		prefillPollMs,
		includeCurrentTime,
		includeCurrentCost,
		maxGitStatusFiles,
		autoCloseZooOpenedFiles,
		autoCloseZooOpenedFilesAfterUserEdited,
		autoCloseZooOpenedNewFiles,
		// Iteration 17 (2026-07-10): Auto-open files in editor tabs
		autoOpenFiles,
		// C7.01 (2026-08-16): Autocompletado — config del modelo
		autocompleteSettings,
		// C27.01 (2026-11-11): Modo Lite — preset + overrides (deferred a "Guardar")
		liteModePreset,
		userSectionVisibilityOverrides,
	} = cachedState

	const apiConfiguration = useMemo(() => cachedState.apiConfiguration ?? {}, [cachedState.apiConfiguration])

	useEffect(() => {
		// Update only when currentApiConfigName is changed.
		// Expected to be triggered by loadApiConfiguration/upsertApiConfiguration.
		if (prevApiConfigName.current === currentApiConfigName) {
			return
		}

		setCachedState((prevCachedState) => ({ ...prevCachedState, ...extensionState }))
		prevApiConfigName.current = currentApiConfigName
		setChangeDetected(false)
	}, [currentApiConfigName, extensionState])

	// Bust the cache when settings are imported.
	useEffect(() => {
		if (!settingsImportedAt || handledSettingsImportedAt.current === settingsImportedAt) {
			return
		}

		handledSettingsImportedAt.current = settingsImportedAt
		setCachedState((prevCachedState) => ({ ...prevCachedState, ...extensionState }))
		setChangeDetected(false)
	}, [settingsImportedAt, extensionState])

	const setCachedStateField: SetCachedStateField<keyof ExtensionStateContextType> = useCallback((field, value) => {
		setCachedState((prevState) => {
			if (prevState[field] === value) {
				return prevState
			}

			setChangeDetected(true)
			return { ...prevState, [field]: value }
		})
	}, [])

	const setApiConfigurationField = useCallback(
		<K extends keyof ProviderSettings>(field: K, value: ProviderSettings[K], isUserAction: boolean = true) => {
			setCachedState((prevState) => {
				if (prevState.apiConfiguration?.[field] === value) {
					return prevState
				}

				const previousValue = prevState.apiConfiguration?.[field]

				// Helper to check if two values are semantically equal
				const areValuesEqual = (a: any, b: any): boolean => {
					if (a === b) return true
					if (a == null && b == null) return true
					if (typeof a !== typeof b) return false
					if (typeof a === "object" && typeof b === "object") {
						return JSON.stringify(a) === JSON.stringify(b)
					}
					return false
				}

				// Only skip change detection for automatic initialization (not user actions)
				// This prevents the dirty state when the component initializes and auto-syncs values
				const isInitialSync =
					!isUserAction &&
					(previousValue === undefined || previousValue === "" || previousValue === null) &&
					value !== undefined &&
					value !== "" &&
					value !== null

				// Also skip if it's an automatic sync with semantically equal values
				const isAutomaticNoOpSync = !isUserAction && areValuesEqual(previousValue, value)

				if (!isInitialSync && !isAutomaticNoOpSync) {
					setChangeDetected(true)
				}
				return { ...prevState, apiConfiguration: { ...prevState.apiConfiguration, [field]: value } }
			})
		},
		[],
	)

	const setExperimentEnabled: SetExperimentEnabled = useCallback((id: ExperimentId, enabled: boolean) => {
		setCachedState((prevState) => {
			if (prevState.experiments?.[id] === enabled) {
				return prevState
			}

			setChangeDetected(true)
			return { ...prevState, experiments: { ...prevState.experiments, [id]: enabled } }
		})
	}, [])

	const setDebug = useCallback((debug: boolean) => {
		setCachedState((prevState) => {
			if (prevState.debug === debug) {
				return prevState
			}

			setChangeDetected(true)
			return { ...prevState, debug }
		})
	}, [])

	const setImageGenerationProvider = useCallback((provider: ImageGenerationProvider) => {
		setCachedState((prevState) => {
			if (prevState.imageGenerationProvider !== provider) {
				setChangeDetected(true)
			}

			return { ...prevState, imageGenerationProvider: provider }
		})
	}, [])

	const setOpenRouterImageApiKey = useCallback((apiKey: string) => {
		setCachedState((prevState) => {
			if (prevState.openRouterImageApiKey !== apiKey) {
				setChangeDetected(true)
			}

			return { ...prevState, openRouterImageApiKey: apiKey }
		})
	}, [])

	const setImageGenerationSelectedModel = useCallback((model: string) => {
		setCachedState((prevState) => {
			if (prevState.openRouterImageGenerationSelectedModel !== model) {
				setChangeDetected(true)
			}

			return { ...prevState, openRouterImageGenerationSelectedModel: model }
		})
	}, [])

	const setCustomSupportPromptsField = useCallback((prompts: Record<string, string | undefined>) => {
		setCachedState((prevState) => {
			const previousStr = JSON.stringify(prevState.customSupportPrompts)
			const newStr = JSON.stringify(prompts)

			if (previousStr === newStr) {
				return prevState
			}

			setChangeDetected(true)
			return { ...prevState, customSupportPrompts: prompts }
		})
	}, [])

	const isSettingValid = !errorMessage

	const handleSubmit = () => {
		if (isSettingValid) {
			vscode.postMessage({
				type: "updateSettings",
				updatedSettings: {
					language,
					alwaysAllowReadOnly: alwaysAllowReadOnly ?? undefined,
					alwaysAllowReadOnlyOutsideWorkspace: alwaysAllowReadOnlyOutsideWorkspace ?? undefined,
					alwaysAllowWrite: alwaysAllowWrite ?? undefined,
					alwaysAllowWriteOutsideWorkspace: alwaysAllowWriteOutsideWorkspace ?? undefined,
					alwaysAllowWriteProtected: alwaysAllowWriteProtected ?? undefined,
					alwaysAllowExecute: alwaysAllowExecute ?? undefined,
					alwaysAllowMcp,
					alwaysAllowModeSwitch,
					allowedCommands: allowedCommands ?? [],
					deniedCommands: deniedCommands ?? [],
					// Note that we use `null` instead of `undefined` since `JSON.stringify`
					// will omit `undefined` when serializing the object and passing it to the
					// extension host. We may need to do the same for other nullable fields.
					allowedMaxRequests: allowedMaxRequests ?? null,
					allowedMaxCost: allowedMaxCost ?? null,
					autoCondenseContext,
					autoCondenseContextPercent,
					soundEnabled: soundEnabled ?? true,
					soundVolume: soundVolume ?? 0.25,
					ttsEnabled,
					ttsSpeed,
					enableCheckpoints: enableCheckpoints ?? false,
					checkpointTimeout: checkpointTimeout ?? DEFAULT_CHECKPOINT_TIMEOUT_SECONDS,
					writeDelayMs,
					diffFuzzyThreshold,
					terminalShellIntegrationTimeout: terminalShellIntegrationTimeout ?? 30_000,
					terminalShellIntegrationDisabled,
					terminalCommandDelay,
					terminalPowershellCounter,
					terminalZshClearEolMark,
					terminalZshOhMy,
					terminalZshP10k,
					terminalZdotdir,
					terminalProfile: terminalProfile ?? "", // "" clears a saved profile; undefined is dropped by JSON.stringify
					terminalOutputPreviewSize: terminalOutputPreviewSize ?? "medium",
					mcpEnabled,
					maxOpenTabsContext: Math.min(Math.max(0, maxOpenTabsContext ?? 20), 500),
					maxWorkspaceFiles: Math.min(Math.max(0, maxWorkspaceFiles ?? 200), 500),
					showRooIgnoredFiles: showRooIgnoredFiles ?? true,
					enableSubfolderRules: enableSubfolderRules ?? false,
					maxImageFileSize: maxImageFileSize ?? 10,
					maxTotalImageSize: maxTotalImageSize ?? 20,
					includeDiagnosticMessages:
						includeDiagnosticMessages !== undefined ? includeDiagnosticMessages : true,
					maxDiagnosticMessages: maxDiagnosticMessages ?? 10,
					alwaysAllowSubtasks,
					alwaysAllowFollowupQuestions: alwaysAllowFollowupQuestions ?? false,
					// C4.01 (2026-08-11): Auto-approval for search_web
					alwaysAllowSearchWeb: alwaysAllowSearchWeb ?? false,
					followupAutoApproveTimeoutMs,
					includeTaskHistoryInEnhance: includeTaskHistoryInEnhance ?? true,
					reasoningBlockCollapsed: reasoningBlockCollapsed ?? false,
					// groupByToolCalls (2026-10-19): persist compact tool grouping (default ON)
					groupByToolCalls: groupByToolCalls ?? true,
					// C16.01 (2026-10-24): persist Context Budget Awareness config
					// (.optional() → tipo | undefined, no | null; undefined se descarta en JSON)
					contextBudget: contextBudget ?? undefined,
					contextStrategy,
					truncateKeepMode,
		truncateKeepPercent,
					// C20.01 (2026-10-27): persist Dynamic Summary config
					buildSummary: buildSummary ?? undefined,
					// C25.01 (2026-11-07): persist Agent Evolution config (blob)
					promptEvolution: promptEvolution ?? undefined,
					// C17.01 (2026-10-25): persist Asistencia en paralelo (blob)
					assistance: assistance ?? undefined,
					chatFontSize: chatFontSize ?? null,
					enterBehavior: enterBehavior ?? "send",
					includeCurrentTime: includeCurrentTime ?? false,
					includeCurrentCost: includeCurrentCost ?? false,
					maxGitStatusFiles: maxGitStatusFiles ?? 0,
					autoCloseZooOpenedFiles: autoCloseZooOpenedFiles ?? DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES,
					autoCloseZooOpenedFilesAfterUserEdited:
						autoCloseZooOpenedFilesAfterUserEdited ?? DEFAULT_AUTO_CLOSE_ZOO_OPENED_FILES_AFTER_USER_EDITED,
					autoCloseZooOpenedNewFiles: autoCloseZooOpenedNewFiles ?? DEFAULT_AUTO_CLOSE_ZOO_OPENED_NEW_FILES,
					// Iteration 17 (2026-07-10): Auto-open files in editor tabs — persist setting
					autoOpenFiles: autoOpenFiles ?? false,
					// C7.01 (2026-08-16): Autocompletado — persist config del modelo (blob)
					autocompleteSettings,
					// C9.02 (2026-08-18): Personalización — persist nombre/icono del agente
						agentName: agentName ?? null,
						agentIcon: agentIcon ?? null,
						// C9.03 (2026-08-19): Color del hilo conductor
						agentColor: agentColor ?? null,
						// C21.02 (2026-11-02): Motion preset ("" → calm)
						chatMotion: chatMotion ?? null,
						// C39.05 (2026-12-26): Forma del hilo conductor
						chatThreadStyle: chatThreadStyle ?? null,
					// Búsqueda Web (2026-10-10): persist motor SearXNG configurable ("" → default)
					searxngUrl: searxngUrl ?? null,
					// Voz (2026-10-11): persist endpoint Whisper ("" → deshabilitado)
					whisperUrl: whisperUrl ?? null,
					// C22.02 (2026-10-29): persist servicio prefill-monitor ("" → default)
					prefillServiceUrl: prefillServiceUrl ?? null,
					prefillServiceApiKey: prefillServiceApiKey ?? null,
					// C22.04 (2026-10-29): persist intervalo de polling ("" → 100ms)
					prefillPollMs: prefillPollMs ?? null,
					profileThresholds,
					imageGenerationProvider,
					openRouterImageApiKey,
					openRouterImageGenerationSelectedModel,
					experiments,
					customSupportPrompts,
					// C27.01 (2026-11-11): Modo Lite — persist preset + overrides
					liteModePreset,
					userSectionVisibilityOverrides,
				},
			})

			// These have more complex logic so they aren't (yet) handled
			// by the `updateSettings` message.
			vscode.postMessage({ type: "upsertApiConfiguration", text: currentApiConfigName, apiConfiguration })
			vscode.postMessage({ type: "debugSetting", bool: cachedState.debug })

			setChangeDetected(false)
		}
	}

	const checkUnsaveChanges = useCallback(
		(then: () => void) => {
			if (isChangeDetected) {
				confirmDialogHandler.current = then
				setDiscardDialogShow(true)
			} else {
				then()
			}
		},
		[isChangeDetected],
	)

	useImperativeHandle(ref, () => ({ checkUnsaveChanges }), [checkUnsaveChanges])

	const onConfirmDialogResult = useCallback(
		(confirm: boolean) => {
			if (confirm) {
				// Discard changes: Reset state and flag
				setCachedState(extensionState) // Revert to original state
				setChangeDetected(false) // Reset change flag
				confirmDialogHandler.current?.() // Execute the pending action (e.g., tab switch)
			}
			// If confirm is false (Cancel), do nothing, dialog closes automatically
		},
		[extensionState], // Depend on extensionState to get the latest original state
	)

	// Handle tab changes with unsaved changes check
	const handleTabChange = useCallback(
		(newTab: SectionName) => {
			if (contentRef.current) {
				scrollPositions.current[activeTab] = contentRef.current.scrollTop
			}
			setActiveTab(newTab)
		},
		[activeTab],
	)

	useLayoutEffect(() => {
		if (contentRef.current) {
			contentRef.current.scrollTop = scrollPositions.current[activeTab] ?? 0
		}
	}, [activeTab])

	// Store direct DOM element refs for each tab
	const tabRefs = useRef<Record<SectionName, HTMLButtonElement | null>>(
		Object.fromEntries(sectionNames.map((name) => [name, null])) as Record<SectionName, HTMLButtonElement | null>,
	)

	// Track whether we're in compact mode
	const [isCompactMode, setIsCompactMode] = useState(false)
	const containerRef = useRef<HTMLDivElement>(null)

	// Setup resize observer to detect when we should switch to compact mode
	useEffect(() => {
		if (!containerRef.current) return

		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				// If container width is less than 500px, switch to compact mode
				setIsCompactMode(entry.contentRect.width < 500)
			}
		})

		observer.observe(containerRef.current)

		return () => {
			observer?.disconnect()
		}
	}, [])

	// Iteration 11 (2026-07-10): Modernized Lucide icons for settings sidebar
	// (2026-10-26): iconos derivados del mapa compartido sectionIcons (sidebar + títulos).
	// C19.03 (2026-10-27): Orden lógico de secciones con divisores visuales + mini títulos por categoría.
	// Cada grupo tiene una etiqueta i18n que se renderiza como título en el sidebar.
	const sectionGroups: { label: string; sections: SectionName[] }[] = [
		{ label: "settings:categories.agent", sections: ["providers", "contextManagement", "buildSummary", "promptEvolution", "autoApprove", "slashCommands", "skills", "rules", "modes", "assistance"] },
		{ label: "settings:categories.integrations", sections: ["mcp", "checkpoints", "worktrees", "autocomplete", "voice", "terminal", "prefill"] },
		{ label: "settings:categories.appearance", sections: ["ui", "notifications", "language", "personalization"] },
		{ label: "settings:categories.other", sections: ["experimental", "about"] },
	]
	// "prompts" sigue oculto (Iteration 18); se incluye al final para que el indexing lo cubra
	const sectionOrder: SectionName[] = useMemo(
		() => [...sectionGroups.flatMap((g) => g.sections), "prompts" as SectionName],
		[],
	)
	const sections: { id: SectionName; icon: LucideIcon }[] = useMemo(
		() => sectionOrder.map((id) => ({ id, icon: sectionIcons[id] })),
		[sectionOrder],
	)

	// C27.01 (2026-11-11): Modo Lite — visibilidad efectiva de una sección.
	// (override del usuario si existe; si no, el preset si está activo; si no, visible)
	// C27.02 (2026-11-12): Lee de cachedState (deferred a "Guardar")
	const getEffectiveSectionVisibility = useCallback(
		(section: SectionName): boolean =>
			// C27.02 (2026-11-12): "ui" es permanente (no ocultable) — casa del control de consistencia visual
			section === "ui" ? true : (userSectionVisibilityOverrides ?? {})[section] ?? (liteModePreset ? !SECTION_ADVANCED_CATALOG[section] : true),
		[userSectionVisibilityOverrides, liteModePreset],
	)

	// C27.01 (2026-11-11): Modo Lite — orden de visibles (para indexing) + alias para el indexing
	const visibleSectionOrder: SectionName[] = useMemo(
		() => sectionOrder.filter((s) => getEffectiveSectionVisibility(s)),
		[sectionOrder, getEffectiveSectionVisibility],
	)
	const visibleSectionNames: SectionName[] = visibleSectionOrder

	// C27.02 (2026-11-12): re-sincronizar el índice de indexing cuando la visibilidad
	// cambia EN CALIENTE (toggle lite/override). Sin esto, indexingTabIndex (contador
	// que solo crece al montar) se desincroniza con el nuevo length → isIndexing se
	// atasca en true con un índice inválido → renderTab=undefined (contenido vacío).
	// Solo interviene si el indexing inicial ya completó (tabTitlesRegistered): fija el
	// contador al nuevo length (indexing completado) sin re-indexear.
	const prevVisibleLenRef = useRef(visibleSectionOrder.length)
	useEffect(() => {
		if (prevVisibleLenRef.current === visibleSectionOrder.length) {
			return
		}
		prevVisibleLenRef.current = visibleSectionOrder.length
		if (tabTitlesRegistered.current) {
			setIndexingTabIndex(visibleSectionOrder.length)
		}
	}, [visibleSectionOrder.length])

	// C27.01 (2026-11-11): Modo Lite — grupos visibles derivados (filtro del sidebar)
	const visibleSectionGroups: { label: string; sections: SectionName[] }[] = useMemo(
		() =>
			sectionGroups
				.map((g) => ({ ...g, sections: g.sections.filter((s) => getEffectiveSectionVisibility(s)) }))
				.filter((g) => g.sections.length > 0),
		[sectionGroups, getEffectiveSectionVisibility],
	)

	// Update target section logic to set active tab
	// C27.01 (2026-11-11): Modo Lite — validar targetSection contra la visibilidad efectiva
	useEffect(() => {
		if (
			targetSection &&
			sectionNames.includes(targetSection as SectionName) &&
			getEffectiveSectionVisibility(targetSection as SectionName)
		) {
			setActiveTab(targetSection as SectionName)
		}
	}, [targetSection, getEffectiveSectionVisibility])

	// Function to scroll the active tab into view for vertical layout
	const scrollToActiveTab = useCallback(() => {
		const activeTabElement = tabRefs.current[activeTab]

		if (activeTabElement) {
			activeTabElement.scrollIntoView({
				behavior: "auto",
				block: "nearest",
			})
		}
	}, [activeTab])

	// Effect to scroll when the active tab changes
	useEffect(() => {
		scrollToActiveTab()
	}, [activeTab, scrollToActiveTab])

	// Effect to scroll when the webview becomes visible
	useLayoutEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			const message = event.data
			if (message.type === "action" && message.action === "didBecomeVisible") {
				scrollToActiveTab()
			}
		}

		window.addEventListener("message", handleMessage)

		return () => {
			window.removeEventListener("message", handleMessage)
		}
	}, [scrollToActiveTab])

	// Search index registry - settings register themselves on mount
	const getSectionLabel = useCallback((section: SectionName) => t(`settings:sections.${section}`), [t])
	const { contextValue: searchContextValue, index: searchIndex } = useSearchIndexRegistry(getSectionLabel)

	// Track which tabs have been indexed (visited at least once)
	const [indexingTabIndex, setIndexingTabIndex] = useState(0)
	const initialTab = useRef<SectionName>(activeTab)
	const isIndexing = indexingTabIndex < visibleSectionOrder.length
	const isIndexingComplete = !isIndexing
	const tabTitlesRegistered = useRef(false)

	// Index all tabs by cycling through them on mount
	useLayoutEffect(() => {
		if (indexingTabIndex >= visibleSectionOrder.length) {
			// All tabs indexed, now register tab titles as searchable items
			if (!tabTitlesRegistered.current && searchContextValue) {
				sections.forEach(({ id }) => {
					const tabTitle = t(`settings:sections.${id}`)
					// Register each tab title as a searchable item
					// Using a special naming convention for tab titles: "tab-{sectionName}"
					searchContextValue.registerSetting({
						settingId: `tab-${id}`,
						section: id,
						label: tabTitle,
					})
				})
				tabTitlesRegistered.current = true
				// Return to initial tab
				setActiveTab(initialTab.current)
			}
			return
		}

		// Move to the next tab on next render
		setIndexingTabIndex((prev) => prev + 1)
	}, [indexingTabIndex, searchContextValue, sections, t])

	// Determine which tab content to render (for indexing or active display)
	const renderTab = isIndexing ? visibleSectionOrder[indexingTabIndex] : activeTab

	// Handle search navigation - switch to the correct tab and scroll to the element
	const handleSearchNavigate = useCallback(
		(section: SectionName, settingId: string) => {
			// Switch to the correct tab
			handleTabChange(section)

			// Wait for the tab to render, then find element by settingId and scroll to it
			requestAnimationFrame(() => {
				setTimeout(() => {
					const element = document.querySelector(`[data-setting-id="${settingId}"]`)
					if (element) {
						element.scrollIntoView({ behavior: "smooth", block: "center" })

						// Add highlight animation
						element.classList.add("settings-highlight")
						setTimeout(() => {
							element.classList.remove("settings-highlight")
						}, 1500)
					}
				}, 100) // Small delay to ensure tab content is rendered
			})
		},
		[handleTabChange],
	)

	return (
		<Tab>
			<TabHeader className="flex justify-between items-center gap-2">
				<div className="flex items-center gap-2 grow">
					<StandardTooltip content={t("settings:header.doneButtonTooltip")}>
						<Button variant="ghost" className="px-1.5 -ml-2" onClick={() => checkUnsaveChanges(onDone)}>
							<ArrowLeft />
							<span className="sr-only">{t("settings:common.done")}</span>
						</Button>
					</StandardTooltip>
					<h3 className="text-vscode-foreground m-0 flex-shrink-0">{t("settings:header.title")}</h3>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					{isIndexingComplete && (
						<SettingsSearch index={searchIndex} onNavigate={handleSearchNavigate} sections={sections} />
					)}
					<StandardTooltip
						content={
							!isSettingValid
								? errorMessage
								: isChangeDetected
									? t("settings:header.saveButtonTooltip")
									: t("settings:header.nothingChangedTooltip")
						}>
						<Button
							variant={isSettingValid ? "primary" : "secondary"}
							className={!isSettingValid ? "!border-vscode-errorForeground" : ""}
							onClick={handleSubmit}
							disabled={!isChangeDetected || !isSettingValid}
							data-testid="save-button">
							{t("settings:common.save")}
						</Button>
					</StandardTooltip>
				</div>
			</TabHeader>

			{/* Vertical tabs layout */}
			<div ref={containerRef} className={cn(settingsTabsContainer, isCompactMode && "narrow")}>
				{/* C27.01 (2026-11-11): Sidebar wrapper — lista de secciones + egress (flex-col, ancho del sidebar) */}
				<div className={cn("flex-shrink-0 flex flex-col overflow-hidden", isCompactMode ? "w-12" : "w-48", isCompactMode && "narrow")}>
				<TabList
					value={activeTab}
					onValueChange={(value) => handleTabChange(value as SectionName)}
					// C37.04 (2026-12-25): in compact mode the scrollbar took a third of the bar. It still
					// scrolls with the wheel, touchpad and keyboard, and the active tab is kept in view.
					className={cn(settingsTabList, isCompactMode && "scrollbar-hide")}
					data-compact={isCompactMode}
					data-testid="settings-tab-list">
					{visibleSectionGroups.map((group, groupIdx) => {
								const groupElements: React.ReactNode[] = []
								// C19.03 (2026-10-27): Divisor visual + mini título de categoría
								if (groupIdx > 0) {
									groupElements.push(
										<div
											key={`divider-${groupIdx}`}
											className="mx-3 my-1 h-px shrink-0"
											style={{ backgroundColor: "var(--rencode-surface-border)" }}
											data-testid="section-divider"
										/>,
									)
								}
								// Mini título de categoría (oculto en modo compacto)
								groupElements.push(
									<div
										key={`cat-title-${groupIdx}`}
										className={cn(
											"px-4 pt-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-50 select-none",
											isCompactMode && "hidden",
										)}
										data-testid={`category-${groupIdx}`}>
										{t(group.label)}
									</div>,
								)
								group.sections.forEach((id) => {
									const Icon = sectionIcons[id]
									const isSelected = id === activeTab
									const onSelect = () => handleTabChange(id)

									const triggerComponent = (
										<TabTrigger
											ref={(element) => (tabRefs.current[id] = element)}
											value={id}
											isSelected={isSelected}
											className={cn(
												isSelected
													? `${settingsTabTrigger} ${settingsTabTriggerActive}`
													: settingsTabTrigger,
												"cursor-pointer focus:ring-0",
											)}
											style={isSelected ? { borderLeftColor: "var(--rencode-color-settings-tab-active)" } : undefined}
											data-testid={`tab-${id}`}
											data-compact={isCompactMode}>
											<div className={cn("flex items-center gap-2", isCompactMode && "justify-center")}>
												<Icon className="w-4 h-4" style={{ color: "var(--rencode-color-settings-icon)" }} />
												<span className="tab-label">{t(`settings:sections.${id}`)}</span>
											</div>
										</TabTrigger>
									)

									if (isCompactMode) {
										groupElements.push(
											<TooltipProvider key={id} delayDuration={300}>
												<Tooltip>
													<TooltipTrigger asChild onClick={onSelect}>
														{React.cloneElement(triggerComponent)}
													</TooltipTrigger>
													<TooltipContent side="right" className="text-base">
														<p className="m-0">{t(`settings:sections.${id}`)}</p>
													</TooltipContent>
												</Tooltip>
											</TooltipProvider>,
										)
									} else {
										groupElements.push(React.cloneElement(triggerComponent, { key: id }))
									}
								})
								return groupElements
							})}
				</TabList>
				</div>

				{/* Content area - renders only the active tab (or indexing tab during initial indexing) */}
				<TabContent
					ref={contentRef}
					className={cn("p-0 flex-1 overflow-auto", isIndexing && "opacity-0")}
					data-testid="settings-content">
					<SearchIndexProvider value={searchContextValue}>
						{/* Providers Section */}
						{renderTab === "providers" && (
							<div>
								<SectionHeader section="providers">{t("settings:sections.providers")}</SectionHeader>

								<Section>
									<ApiConfigManager
										currentApiConfigName={currentApiConfigName}
										listApiConfigMeta={listApiConfigMeta}
										onSelectConfig={(configName: string) =>
											checkUnsaveChanges(() =>
												vscode.postMessage({ type: "loadApiConfiguration", text: configName }),
											)
										}
										onDeleteConfig={(configName: string) =>
											vscode.postMessage({ type: "deleteApiConfiguration", text: configName })
										}
										onRenameConfig={(oldName: string, newName: string) => {
											vscode.postMessage({
												type: "renameApiConfiguration",
												values: { oldName, newName },
												apiConfiguration,
											})
											prevApiConfigName.current = newName
										}}
										onUpsertConfig={(configName: string) =>
											vscode.postMessage({
												type: "upsertApiConfiguration",
												text: configName,
												apiConfiguration,
											})
										}
									/>
									<ApiOptions
										uriScheme={uriScheme}
										apiConfiguration={apiConfiguration}
										setApiConfigurationField={setApiConfigurationField}
										errorMessage={errorMessage}
										setErrorMessage={setErrorMessage}
									/>
								</Section>
							</div>
						)}

						{/* C7.01 (2026-08-16): Autocompletado Section */}
						{renderTab === "autocomplete" && (
							<AutocompleteSettings
								value={autocompleteSettings}
								onChange={(value) => setCachedStateField("autocompleteSettings", value)}
							/>
						)}

						{/* Auto-Approve Section */}
						{renderTab === "autoApprove" && (
							<AutoApproveSettings
								alwaysAllowReadOnly={alwaysAllowReadOnly}
								alwaysAllowReadOnlyOutsideWorkspace={alwaysAllowReadOnlyOutsideWorkspace}
								alwaysAllowWrite={alwaysAllowWrite}
								alwaysAllowWriteOutsideWorkspace={alwaysAllowWriteOutsideWorkspace}
								alwaysAllowWriteProtected={alwaysAllowWriteProtected}
								alwaysAllowMcp={alwaysAllowMcp}
								alwaysAllowModeSwitch={alwaysAllowModeSwitch}
								alwaysAllowSubtasks={alwaysAllowSubtasks}
								alwaysAllowExecute={alwaysAllowExecute}
								alwaysAllowFollowupQuestions={alwaysAllowFollowupQuestions}
								// C4.01 (2026-08-11): Auto-approval for search_web
								alwaysAllowSearchWeb={alwaysAllowSearchWeb}
								followupAutoApproveTimeoutMs={followupAutoApproveTimeoutMs}
								allowedCommands={allowedCommands}
								allowedMaxRequests={allowedMaxRequests ?? undefined}
								allowedMaxCost={allowedMaxCost ?? undefined}
								deniedCommands={deniedCommands}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* Slash Commands Section */}
						{renderTab === "slashCommands" && <SlashCommandsSettings />}

						{/* Skills Section */}
						{renderTab === "skills" && <SkillsSettings />}

						{/* Rules Section */}
						{renderTab === "rules" && <RulesSettings />}

						{/* Checkpoints Section */}
						{renderTab === "checkpoints" && (
							<CheckpointSettings
								enableCheckpoints={enableCheckpoints}
								checkpointTimeout={checkpointTimeout}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* Notifications Section */}
						{renderTab === "notifications" && (
							<NotificationSettings
								ttsEnabled={ttsEnabled}
								ttsSpeed={ttsSpeed}
								soundEnabled={soundEnabled}
								soundVolume={soundVolume}
								setCachedStateField={setCachedStateField}
							/>
						)}
	
						{/* Voz (2026-10-11): entrada por voz vía Whisper */}
						{renderTab === "voice" && (
							<VoiceSettings
								whisperUrl={whisperUrl}
								setCachedStateField={setCachedStateField}
							/>
						)}
	
						{/* Context Management Section */}
						{renderTab === "contextManagement" && (
							<ContextManagementSettings
								autoCondenseContext={autoCondenseContext}
								autoCondenseContextPercent={autoCondenseContextPercent}
								listApiConfigMeta={listApiConfigMeta ?? []}
								maxOpenTabsContext={maxOpenTabsContext}
								maxWorkspaceFiles={maxWorkspaceFiles ?? 200}
								showRooIgnoredFiles={showRooIgnoredFiles}
								enableSubfolderRules={enableSubfolderRules}
								maxImageFileSize={maxImageFileSize}
								maxTotalImageSize={maxTotalImageSize}
								profileThresholds={profileThresholds}
								includeDiagnosticMessages={includeDiagnosticMessages}
								maxDiagnosticMessages={maxDiagnosticMessages}
								writeDelayMs={writeDelayMs}
								diffFuzzyThreshold={diffFuzzyThreshold}
								includeCurrentTime={includeCurrentTime}
								includeCurrentCost={includeCurrentCost}
								maxGitStatusFiles={maxGitStatusFiles}
								customSupportPrompts={customSupportPrompts || {}}
								setCustomSupportPrompts={setCustomSupportPromptsField}
								contextBudget={contextBudget}
								contextStrategy={contextStrategy}
								truncateKeepMode={truncateKeepMode}
								truncateKeepPercent={truncateKeepPercent}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* C20.01 (2026-10-27): Dynamic Summary (Resumen Dinámico) */}
						{renderTab === "buildSummary" && (
							<DynamicSummarySettings
								buildSummary={buildSummary}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* C25.01 (2026-11-07): Agent Evolution (mejoras duraderas al system prompt) */}
						{renderTab === "promptEvolution" && (
							<PromptEvolutionSettings
								promptEvolution={promptEvolution}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* Terminal Section */}
						{renderTab === "terminal" && (
							<TerminalSettings
								terminalOutputPreviewSize={terminalOutputPreviewSize}
								terminalShellIntegrationTimeout={terminalShellIntegrationTimeout}
								terminalShellIntegrationDisabled={terminalShellIntegrationDisabled}
								terminalCommandDelay={terminalCommandDelay}
								terminalPowershellCounter={terminalPowershellCounter}
								terminalZshClearEolMark={terminalZshClearEolMark}
								terminalZshOhMy={terminalZshOhMy}
								terminalZshP10k={terminalZshP10k}
								terminalZdotdir={terminalZdotdir}
								terminalProfile={terminalProfile}
								onTerminalProfilePickerOpened={() => setChangeDetected(true)}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* Modes Section */}
						{renderTab === "modes" && <ModesView />}
	
						{/* C9.02 (2026-08-18): Personalización Section */}
						{renderTab === "personalization" && (
							<PersonalizationSettings
									agentName={agentName}
									agentIcon={agentIcon}
									agentColor={agentColor}
									chatMotion={chatMotion}
									chatThreadStyle={chatThreadStyle}
									setCachedStateField={setCachedStateField}
								/>
						)}

						{/* MCP Section */}
						{renderTab === "mcp" && <McpView />}

						{/* Worktrees Section */}
						{renderTab === "worktrees" && <WorktreesView />}

						{/* Iteration 18 (2026-07-10): Ocultamiento de elementos UI - Tab "Indicaciones" */}
						{/*
						{renderTab === "prompts" && (
							<PromptsSettings
								customSupportPrompts={customSupportPrompts || {}}
								setCustomSupportPrompts={setCustomSupportPromptsField}
								includeTaskHistoryInEnhance={includeTaskHistoryInEnhance}
								setIncludeTaskHistoryInEnhance={(value) =>
									setCachedStateField("includeTaskHistoryInEnhance", value)
								}
							/>
						)}
						*/}

						{/* UI Section */}
						{renderTab === "ui" && (
							<>
								{/* C27.02 (2026-11-12): Consistencia visual — control de secciones (arriba, no colapsable) */}
								<SectionVisibilityControl
									liteModePreset={liteModePreset ?? false}
									sections={sectionOrder}
									getEffectiveSectionVisibility={getEffectiveSectionVisibility}
									onApplyOverride={(section, visible) => {
										const newOverrides = { ...(userSectionVisibilityOverrides ?? {}), [section]: visible }
										setCachedStateField("userSectionVisibilityOverrides", newOverrides)
									}}
									onApplyPreset={(apply) => {
										setCachedStateField("liteModePreset", apply)
										if (!apply) setCachedStateField("userSectionVisibilityOverrides", {})
									}}
									onReset={() => {
										setCachedStateField("liteModePreset", false)
										setCachedStateField("userSectionVisibilityOverrides", {})
									}}
								/>
								<UISettings
									reasoningBlockCollapsed={reasoningBlockCollapsed ?? true}
									enterBehavior={enterBehavior ?? "send"}
									chatFontSize={chatFontSize ?? undefined}
									autoCloseZooOpenedFiles={autoCloseZooOpenedFiles}
									autoCloseZooOpenedFilesAfterUserEdited={autoCloseZooOpenedFilesAfterUserEdited}
									autoCloseZooOpenedNewFiles={autoCloseZooOpenedNewFiles}
									// Iteration 17 (2026-07-10): Auto-open files in editor tabs
									autoOpenFiles={autoOpenFiles ?? false}
									// groupByToolCalls (2026-10-19): Compact display of consecutive tool calls
									groupByToolCalls={groupByToolCalls ?? false}
									setCachedStateField={setCachedStateField}
								/>
							</>
						)}

						{/* Experimental Section */}
						{renderTab === "experimental" && (
							<ExperimentalSettings
								setExperimentEnabled={setExperimentEnabled}
								experiments={experiments}
								apiConfiguration={apiConfiguration}
								setApiConfigurationField={setApiConfigurationField}
								imageGenerationProvider={imageGenerationProvider}
								openRouterImageApiKey={openRouterImageApiKey as string | undefined}
								openRouterImageGenerationSelectedModel={
									openRouterImageGenerationSelectedModel as string | undefined
								}
								setImageGenerationProvider={setImageGenerationProvider}
								setOpenRouterImageApiKey={setOpenRouterImageApiKey}
								setImageGenerationSelectedModel={setImageGenerationSelectedModel}
							/>
						)}

						{/* Búsqueda Web (2026-10-10): motor SearXNG configurable */}
						{renderTab === "webSearch" && (
							<WebSearchSettings
								searxngUrl={searxngUrl}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* C17.01 (2026-10-25): Asistencia en paralelo */}
						{renderTab === "assistance" && (
							<AssistanceSettings
								assistance={assistance}
								listApiConfigMeta={listApiConfigMeta ?? []}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* C22.02 (2026-10-29): Prefill monitor */}
						{renderTab === "prefill" && (
							<PrefillSettings
								prefillServiceUrl={prefillServiceUrl}
								prefillServiceApiKey={prefillServiceApiKey}
								prefillPollMs={prefillPollMs}
								setCachedStateField={setCachedStateField}
							/>
						)}

						{/* Language Section */}
						{renderTab === "language" && (
							<LanguageSettings language={language || "en"} setCachedStateField={setCachedStateField} />
						)}

						{/* About Section */}
						{renderTab === "about" && (
							<About
								debug={cachedState.debug}
								setDebug={setDebug}
							/>
						)}
					</SearchIndexProvider>
				</TabContent>
			</div>

			<AlertDialog open={isDiscardDialogShow} onOpenChange={setDiscardDialogShow}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							<AlertTriangle className="w-5 h-5 text-yellow-500" />
							{t("settings:unsavedChangesDialog.title")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("settings:unsavedChangesDialog.description")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel onClick={() => onConfirmDialogResult(false)}>
							{t("settings:unsavedChangesDialog.cancelButton")}
						</AlertDialogCancel>
						<AlertDialogAction onClick={() => onConfirmDialogResult(true)}>
							{t("settings:unsavedChangesDialog.discardButton")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</Tab>
	)
})

export default memo(SettingsView)
