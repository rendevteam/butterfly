import { HTMLAttributes } from "react"
import React from "react"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { VSCodeCheckbox, VSCodeTextArea } from "@vscode/webview-ui-toolkit/react"
import { FoldVertical } from "lucide-react"
import {
	type ContextStrategy,
	type TruncateKeepMode,
	CONTEXT_STRATEGIES,
	DEFAULT_CONTEXT_BUDGET,
	DEFAULT_CONTEXT_STRATEGY,
	DEFAULT_DIFF_FUZZY_THRESHOLD,
	DEFAULT_TRUNCATE_KEEP_MODE,
	DEFAULT_TRUNCATE_KEEP_PERCENT,
	MAX_TRUNCATE_KEEP_PERCENT,
	MIN_TRUNCATE_KEEP_PERCENT,
	smartKeepPercent,
	TRUNCATE_KEEP_MODES,
} from "@ren-code/types"

import { supportPrompt } from "@roo/support-prompt"

import { cn } from "@/lib/utils"
import {
	Input,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Slider,
	Button,
	StandardTooltip,
} from "@/components/ui"

import { SetCachedStateField } from "./types"
import { SectionHeader } from "./SectionHeader"
import { Section } from "./Section"
import { SearchableSetting } from "./SearchableSetting"
import { vscode } from "@/utils/vscode"

type ContextManagementSettingsProps = HTMLAttributes<HTMLDivElement> & {
	autoCondenseContext: boolean
	autoCondenseContextPercent: number
	// C38.01 (2026-12-25): condense or truncate
	contextStrategy?: ContextStrategy
	truncateKeepMode?: TruncateKeepMode
	truncateKeepPercent?: number
	listApiConfigMeta: any[]
	maxOpenTabsContext: number
	maxWorkspaceFiles: number
	showRooIgnoredFiles?: boolean
	enableSubfolderRules?: boolean
	maxImageFileSize?: number
	maxTotalImageSize?: number
	profileThresholds?: Record<string, number>
	includeDiagnosticMessages?: boolean
	maxDiagnosticMessages?: number
	writeDelayMs: number
	diffFuzzyThreshold?: number
	includeCurrentTime?: boolean
	includeCurrentCost?: boolean
	maxGitStatusFiles?: number
	customSupportPrompts: Record<string, string | undefined>
	setCustomSupportPrompts: (prompts: Record<string, string | undefined>) => void
	// C16.01 (2026-10-24): Context Budget Awareness
	contextBudget?: {
		enabled?: boolean
		init?: boolean
		mid?: boolean
		high?: boolean
		initMessage?: string
		midMessage?: string
		highMessage?: string
	}
	setCachedStateField: SetCachedStateField<
		| "autoCondenseContext"
		| "autoCondenseContextPercent"
		| "maxOpenTabsContext"
		| "maxWorkspaceFiles"
		| "showRooIgnoredFiles"
		| "enableSubfolderRules"
		| "maxImageFileSize"
		| "maxTotalImageSize"
		| "profileThresholds"
		| "includeDiagnosticMessages"
		| "maxDiagnosticMessages"
		| "writeDelayMs"
		| "diffFuzzyThreshold"
		| "includeCurrentTime"
		| "includeCurrentCost"
		| "maxGitStatusFiles"
		| "contextBudget"
		| "contextStrategy"
		| "truncateKeepMode"
		| "truncateKeepPercent"
	>
}

export const ContextManagementSettings = ({
	autoCondenseContext,
	autoCondenseContextPercent,
	listApiConfigMeta,
	maxOpenTabsContext,
	maxWorkspaceFiles,
	showRooIgnoredFiles,
	enableSubfolderRules,
	setCachedStateField,
	maxImageFileSize,
	maxTotalImageSize,
	profileThresholds = {},
	includeDiagnosticMessages,
	maxDiagnosticMessages,
	writeDelayMs,
	diffFuzzyThreshold,
	includeCurrentTime,
	includeCurrentCost,
	maxGitStatusFiles,
	customSupportPrompts,
	setCustomSupportPrompts,
	contextBudget,
	contextStrategy = DEFAULT_CONTEXT_STRATEGY,
	truncateKeepMode = DEFAULT_TRUNCATE_KEEP_MODE,
	truncateKeepPercent = DEFAULT_TRUNCATE_KEEP_PERCENT,
	className,
	...props
}: ContextManagementSettingsProps) => {
	const { t } = useAppTranslation()
	const [selectedThresholdProfile, setSelectedThresholdProfile] = React.useState<string>("default")

	// C16.01 (2026-10-24): Helper type-safe para actualizar contextBudget.
	// Siempre construye un ContextBudgetConfig completo (enabled/init/mid/high como
	// boolean concreto) para satisfacer el tipo de setCachedStateField.
	const updateContextBudget = (partial: Partial<NonNullable<typeof contextBudget>> = {}) => {
		const current = contextBudget ?? {}
		setCachedStateField("contextBudget", {
			enabled: partial.enabled ?? current.enabled ?? DEFAULT_CONTEXT_BUDGET.enabled,
			init: partial.init ?? current.init ?? DEFAULT_CONTEXT_BUDGET.init,
			mid: partial.mid ?? current.mid ?? DEFAULT_CONTEXT_BUDGET.mid,
			high: partial.high ?? current.high ?? DEFAULT_CONTEXT_BUDGET.high,
			initMessage:
				partial.initMessage !== undefined ? partial.initMessage : current.initMessage ?? undefined,
			midMessage: partial.midMessage !== undefined ? partial.midMessage : current.midMessage ?? undefined,
			highMessage:
				partial.highMessage !== undefined ? partial.highMessage : current.highMessage ?? undefined,
		})
	}

	// Helper function to get the CONDENSE prompt value
	const getCondensePromptValue = (): string => {
		return supportPrompt.get(customSupportPrompts, "CONDENSE")
	}

	// Helper function to update the CONDENSE prompt
	const updateCondensePrompt = (value: string | undefined) => {
		const updatedPrompts = { ...customSupportPrompts }
		if (value === undefined) {
			delete updatedPrompts["CONDENSE"]
		} else {
			updatedPrompts["CONDENSE"] = value
		}
		setCustomSupportPrompts(updatedPrompts)
	}

	// Helper function to reset the CONDENSE prompt to default
	const handleCondenseReset = () => {
		const updatedPrompts = { ...customSupportPrompts }
		delete updatedPrompts["CONDENSE"]
		setCustomSupportPrompts(updatedPrompts)
	}

	// Helper function to get the current threshold value based on selected profile
	const getCurrentThresholdValue = () => {
		if (selectedThresholdProfile === "default") {
			return autoCondenseContextPercent
		}
		const profileThreshold = profileThresholds[selectedThresholdProfile]
		if (profileThreshold === undefined || profileThreshold === -1) {
			return autoCondenseContextPercent // Use default if profile not configured or set to -1
		}
		return profileThreshold
	}

	// Helper function to handle threshold changes
	const handleThresholdChange = (value: number) => {
		if (selectedThresholdProfile === "default") {
			setCachedStateField("autoCondenseContextPercent", value)
		} else {
			const newThresholds = {
				...profileThresholds,
				[selectedThresholdProfile]: value,
			}

			setCachedStateField("profileThresholds", newThresholds)
			vscode.postMessage({ type: "updateSettings", updatedSettings: { profileThresholds: newThresholds } })
		}
	}
	return (
		<div className={cn("flex flex-col gap-2", className)} {...props}>
			<SectionHeader section="contextManagement" description={t("settings:contextManagement.description")}>
				{t("settings:sections.contextManagement")}
			</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="context-open-tabs"
					section="contextManagement"
					label={t("settings:contextManagement.openTabs.label")}>
					<span className="block font-medium mb-1">{t("settings:contextManagement.openTabs.label")}</span>
					<div className="flex items-center gap-2">
						<Slider
							min={0}
							max={500}
							step={1}
							value={[maxOpenTabsContext ?? 20]}
							onValueChange={([value]) => setCachedStateField("maxOpenTabsContext", value)}
							data-testid="open-tabs-limit-slider"
						/>
						<span className="w-10">{maxOpenTabsContext ?? 20}</span>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.openTabs.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-workspace-files"
					section="contextManagement"
					label={t("settings:contextManagement.workspaceFiles.label")}>
					<span className="block font-medium mb-1">
						{t("settings:contextManagement.workspaceFiles.label")}
					</span>
					<div className="flex items-center gap-2">
						<Slider
							min={0}
							max={500}
							step={1}
							value={[maxWorkspaceFiles ?? 200]}
							onValueChange={([value]) => setCachedStateField("maxWorkspaceFiles", value)}
							data-testid="workspace-files-limit-slider"
						/>
						<span className="w-10">{maxWorkspaceFiles ?? 200}</span>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.workspaceFiles.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-max-git-status-files"
					section="contextManagement"
					label={t("settings:contextManagement.maxGitStatusFiles.label")}>
					<span className="block font-medium mb-1">
						{t("settings:contextManagement.maxGitStatusFiles.label")}
					</span>
					<div className="flex items-center gap-2">
						<Slider
							min={0}
							max={50}
							step={1}
							value={[maxGitStatusFiles ?? 0]}
							onValueChange={([value]) => setCachedStateField("maxGitStatusFiles", value)}
							data-testid="max-git-status-files-slider"
						/>
						<span className="w-10">{maxGitStatusFiles ?? 0}</span>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.maxGitStatusFiles.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-show-rooignored-files"
					section="contextManagement"
					label={t("settings:contextManagement.rooignore.label")}>
					<VSCodeCheckbox
						checked={showRooIgnoredFiles}
						onChange={(e: any) => setCachedStateField("showRooIgnoredFiles", e.target.checked)}
						data-testid="show-rooignored-files-checkbox">
						<label className="block font-medium mb-1">
							{t("settings:contextManagement.rooignore.label")}
						</label>
					</VSCodeCheckbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:contextManagement.rooignore.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-enable-subfolder-rules"
					section="contextManagement"
					label={t("settings:contextManagement.enableSubfolderRules.label")}>
					<VSCodeCheckbox
						checked={enableSubfolderRules}
						onChange={(e: any) => setCachedStateField("enableSubfolderRules", e.target.checked)}
						data-testid="enable-subfolder-rules-checkbox">
						<label className="block font-medium mb-1">
							{t("settings:contextManagement.enableSubfolderRules.label")}
						</label>
					</VSCodeCheckbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:contextManagement.enableSubfolderRules.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-max-image-file-size"
					section="contextManagement"
					label={t("settings:contextManagement.maxImageFileSize.label")}>
					<div className="flex flex-col gap-2">
						<span className="font-medium">{t("settings:contextManagement.maxImageFileSize.label")}</span>
						<div className="flex items-center gap-4">
							<Input
								type="number"
								pattern="[0-9]*"
								className="w-24 bg-vscode-input-background text-vscode-input-foreground border border-vscode-input-border px-2 py-1 rounded text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
								value={maxImageFileSize ?? 5}
								min={1}
								max={100}
								onChange={(e) => {
									const newValue = parseInt(e.target.value, 10)
									if (!isNaN(newValue) && newValue >= 1 && newValue <= 100) {
										setCachedStateField("maxImageFileSize", newValue)
									}
								}}
								onClick={(e) => e.currentTarget.select()}
								data-testid="max-image-file-size-input"
							/>
							<span>{t("settings:contextManagement.maxImageFileSize.mb")}</span>
						</div>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-2">
						{t("settings:contextManagement.maxImageFileSize.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-max-total-image-size"
					section="contextManagement"
					label={t("settings:contextManagement.maxTotalImageSize.label")}>
					<div className="flex flex-col gap-2">
						<span className="font-medium">{t("settings:contextManagement.maxTotalImageSize.label")}</span>
						<div className="flex items-center gap-4">
							<Input
								type="number"
								pattern="[0-9]*"
								className="w-24 bg-vscode-input-background text-vscode-input-foreground border border-vscode-input-border px-2 py-1 rounded text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
								value={maxTotalImageSize ?? 20}
								min={1}
								max={500}
								onChange={(e) => {
									const newValue = parseInt(e.target.value, 10)
									if (!isNaN(newValue) && newValue >= 1 && newValue <= 500) {
										setCachedStateField("maxTotalImageSize", newValue)
									}
								}}
								onClick={(e) => e.currentTarget.select()}
								data-testid="max-total-image-size-input"
							/>
							<span>{t("settings:contextManagement.maxTotalImageSize.mb")}</span>
						</div>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-2">
						{t("settings:contextManagement.maxTotalImageSize.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-include-diagnostic-messages"
					section="contextManagement"
					label={t("settings:contextManagement.diagnostics.includeMessages.label")}>
					<VSCodeCheckbox
						checked={includeDiagnosticMessages}
						onChange={(e: any) => setCachedStateField("includeDiagnosticMessages", e.target.checked)}
						data-testid="include-diagnostic-messages-checkbox">
						<label className="block font-medium mb-1">
							{t("settings:contextManagement.diagnostics.includeMessages.label")}
						</label>
					</VSCodeCheckbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:contextManagement.diagnostics.includeMessages.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-max-diagnostic-messages"
					section="contextManagement"
					label={t("settings:contextManagement.diagnostics.maxMessages.label")}>
					<span className="block font-medium mb-1">
						{t("settings:contextManagement.diagnostics.maxMessages.label")}
					</span>
					<div className="flex items-center gap-2">
						<Slider
							min={1}
							max={100}
							step={1}
							value={[
								maxDiagnosticMessages !== undefined && maxDiagnosticMessages <= 0
									? 100
									: (maxDiagnosticMessages ?? 50),
							]}
							onValueChange={([value]) => {
								// When slider reaches 100, set to -1 (unlimited)
								setCachedStateField("maxDiagnosticMessages", value === 100 ? -1 : value)
							}}
							data-testid="max-diagnostic-messages-slider"
							aria-label={t("settings:contextManagement.diagnostics.maxMessages.label")}
							aria-valuemin={1}
							aria-valuemax={100}
							aria-valuenow={
								maxDiagnosticMessages !== undefined && maxDiagnosticMessages <= 0
									? 100
									: (maxDiagnosticMessages ?? 50)
							}
							aria-valuetext={
								(maxDiagnosticMessages !== undefined && maxDiagnosticMessages <= 0) ||
								maxDiagnosticMessages === 100
									? t("settings:contextManagement.diagnostics.maxMessages.unlimitedLabel")
									: `${maxDiagnosticMessages ?? 50} ${t("settings:contextManagement.diagnostics.maxMessages.label")}`
							}
						/>
						<span className="w-20 text-sm font-medium">
							{(maxDiagnosticMessages !== undefined && maxDiagnosticMessages <= 0) ||
							maxDiagnosticMessages === 100
								? t("settings:contextManagement.diagnostics.maxMessages.unlimitedLabel")
								: (maxDiagnosticMessages ?? 50)}
						</span>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setCachedStateField("maxDiagnosticMessages", 50)}
							title={t("settings:contextManagement.diagnostics.maxMessages.resetTooltip")}
							className="p-1 h-6 w-6"
							disabled={maxDiagnosticMessages === 50}>
							<span className="codicon codicon-discard" />
						</Button>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.diagnostics.maxMessages.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-write-delay"
					section="contextManagement"
					label={t("settings:contextManagement.diagnostics.delayAfterWrite.label")}>
					<span className="block font-medium mb-1">
						{t("settings:contextManagement.diagnostics.delayAfterWrite.label")}
					</span>
					<div className="flex items-center gap-2">
						<Slider
							min={0}
							max={5000}
							step={100}
							value={[writeDelayMs]}
							onValueChange={([value]) => setCachedStateField("writeDelayMs", value)}
							data-testid="write-delay-slider"
						/>
						<span className="w-20">{writeDelayMs}ms</span>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.diagnostics.delayAfterWrite.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-diff-fuzzy-threshold"
					section="contextManagement"
					label={t("settings:contextManagement.fileEdits.diffFuzzyThreshold.label")}>
					<span className="block font-medium mb-1">
						{t("settings:contextManagement.fileEdits.diffFuzzyThreshold.label")}
					</span>
					<div className="flex items-center gap-2">
						<Slider
							min={0.5}
							max={1}
							step={0.01}
							value={[diffFuzzyThreshold ?? DEFAULT_DIFF_FUZZY_THRESHOLD]}
							onValueChange={([value]) => setCachedStateField("diffFuzzyThreshold", value)}
							data-testid="diff-fuzzy-threshold-slider"
						/>
						<span className="w-20">
							{((diffFuzzyThreshold ?? DEFAULT_DIFF_FUZZY_THRESHOLD) * 100).toFixed(0)}%
						</span>
					</div>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:contextManagement.fileEdits.diffFuzzyThreshold.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-include-current-time"
					section="contextManagement"
					label={t("settings:contextManagement.includeCurrentTime.label")}>
					<VSCodeCheckbox
						checked={includeCurrentTime}
						onChange={(e: any) => setCachedStateField("includeCurrentTime", e.target.checked)}
						data-testid="include-current-time-checkbox">
						<label className="block font-medium mb-1">
							{t("settings:contextManagement.includeCurrentTime.label")}
						</label>
					</VSCodeCheckbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:contextManagement.includeCurrentTime.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="context-include-current-cost"
					section="contextManagement"
					label={t("settings:contextManagement.includeCurrentCost.label")}>
					<VSCodeCheckbox
						checked={includeCurrentCost}
						onChange={(e: any) => setCachedStateField("includeCurrentCost", e.target.checked)}
						data-testid="include-current-cost-checkbox">
						<label className="block font-medium mb-1">
							{t("settings:contextManagement.includeCurrentCost.label")}
						</label>
					</VSCodeCheckbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:contextManagement.includeCurrentCost.description")}
					</div>
				</SearchableSetting>
			</Section>
			<Section className="pt-2">
				{/* Context Condensing Prompt Editor */}
				<SearchableSetting
					settingId="context-condense-prompt"
					section="contextManagement"
					label={t("prompts:supportPrompts.types.CONDENSE.label")}>
					<div className="flex justify-between items-center mb-1">
						<label className="block font-medium">{t("prompts:supportPrompts.types.CONDENSE.label")}</label>
						<StandardTooltip content={t("prompts:supportPrompts.resetPrompt", { promptType: "CONDENSE" })}>
							<Button variant="ghost" size="icon" onClick={handleCondenseReset}>
								<span className="codicon codicon-discard"></span>
							</Button>
						</StandardTooltip>
					</div>
					<div className="text-sm text-vscode-descriptionForeground mb-2">
						{t("prompts:supportPrompts.types.CONDENSE.description")}
					</div>
					<VSCodeTextArea
						resize="vertical"
						value={getCondensePromptValue()}
						onInput={(e) => {
							const value =
								(e as unknown as CustomEvent)?.detail?.target?.value ??
								((e as any).target as HTMLTextAreaElement).value
							updateCondensePrompt(value)
						}}
						rows={6}
						className="w-full"
						data-testid="condense-prompt-textarea"
					/>
				</SearchableSetting>

				{/* Auto Condense Context */}
				<SearchableSetting
					settingId="context-strategy"
					section="contextManagement"
					label={t("settings:contextManagement.strategy.label")}>
					<span className="block font-medium mb-1">{t("settings:contextManagement.strategy.label")}</span>
					<Select
						value={contextStrategy}
						onValueChange={(value) => setCachedStateField("contextStrategy", value as ContextStrategy)}>
						<SelectTrigger className="w-full" data-testid="context-strategy-select">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{CONTEXT_STRATEGIES.map((strategy) => (
								<SelectItem key={strategy} value={strategy}>
									{t(`settings:contextManagement.strategy.${strategy}.name`)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<div className="text-vscode-descriptionForeground text-sm mt-1">
						{t(`settings:contextManagement.strategy.${contextStrategy}.description`)}
					</div>
				</SearchableSetting>
				{contextStrategy === "truncate" && (
					<SearchableSetting
						settingId="context-truncate-keep"
						section="contextManagement"
						label={t("settings:contextManagement.truncateKeep.label")}
						className="pl-3 rencode-border-l">
						<span className="block font-medium mb-1">
							{t("settings:contextManagement.truncateKeep.label")}
						</span>
						<Select
							value={truncateKeepMode}
							onValueChange={(value) => setCachedStateField("truncateKeepMode", value as TruncateKeepMode)}>
							<SelectTrigger className="w-full" data-testid="truncate-keep-mode-select">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{TRUNCATE_KEEP_MODES.map((mode) => (
									<SelectItem key={mode} value={mode}>
										{t(`settings:contextManagement.truncateKeep.${mode}.name`)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{truncateKeepMode === "fixed" && (
							<div className="flex items-center gap-2 mt-2">
								<Slider
									min={MIN_TRUNCATE_KEEP_PERCENT}
									max={MAX_TRUNCATE_KEEP_PERCENT}
									step={5}
									value={[truncateKeepPercent]}
									onValueChange={([value]) => setCachedStateField("truncateKeepPercent", value)}
									data-testid="truncate-keep-slider"
								/>
								<span className="w-10">{truncateKeepPercent}%</span>
							</div>
						)}
						<div className="text-vscode-descriptionForeground text-sm mt-1" data-testid="truncate-keep-description">
							{t(`settings:contextManagement.truncateKeep.${truncateKeepMode}.description`, {
								low: Math.round(smartKeepPercent(0.25)),
								mid: Math.round(smartKeepPercent(0.5)),
								high: Math.round(smartKeepPercent(0.99)),
							})}
						</div>
					</SearchableSetting>
				)}
				<SearchableSetting
					settingId="context-auto-condense"
					section="contextManagement"
					label={t("settings:contextManagement.autoCondenseContext.name")}>
					<VSCodeCheckbox
						checked={autoCondenseContext}
						onChange={(e: any) => setCachedStateField("autoCondenseContext", e.target.checked)}
						data-testid="auto-condense-context-checkbox">
						<span className="font-medium">
							{contextStrategy === "truncate"
								? t("settings:contextManagement.autoTruncate")
								: t("settings:contextManagement.autoCondenseContext.name")}
						</span>
					</VSCodeCheckbox>
				</SearchableSetting>
				{autoCondenseContext && (
					<div className="flex flex-col gap-3 pl-3 rencode-border-l">
						<div className="rencode-settings-subtitle flex items-center" style={{ gap: "var(--rencode-settings-subtitle-gap)" }}>
							<FoldVertical size={16} />
							<div>
								{contextStrategy === "truncate"
									? t("settings:contextManagement.truncateThreshold")
									: t("settings:contextManagement.condensingThreshold.label")}
							</div>
						</div>
						<div>
							<Select
								value={selectedThresholdProfile || "default"}
								onValueChange={(value) => {
									setSelectedThresholdProfile(value)
								}}
								data-testid="threshold-profile-select">
								<SelectTrigger className="w-full">
									<SelectValue
										placeholder={
											t("settings:contextManagement.condensingThreshold.selectProfile") ||
											"Select profile for threshold"
										}
									/>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="default">
										{t("settings:contextManagement.condensingThreshold.defaultProfile") ||
											"Default (applies to all unconfigured profiles)"}
									</SelectItem>
									{(listApiConfigMeta || []).map((config) => {
										const profileThreshold = profileThresholds[config.id]
										const thresholdDisplay =
											profileThreshold !== undefined
												? profileThreshold === -1
													? ` ${t(
															"settings:contextManagement.condensingThreshold.usesGlobal",
															{
																threshold: autoCondenseContextPercent,
															},
														)}`
													: ` (${profileThreshold}%)`
												: ""
										return (
											<SelectItem key={config.id} value={config.id}>
												{config.name}
												{thresholdDisplay}
											</SelectItem>
										)
									})}
								</SelectContent>
							</Select>
						</div>

						{/* Threshold Slider */}
						<div>
							<div className="flex items-center gap-2">
								<Slider
									min={10}
									max={100}
									step={1}
									value={[getCurrentThresholdValue()]}
									onValueChange={([value]) => handleThresholdChange(value)}
									data-testid="condense-threshold-slider"
								/>
								<span className="w-20">{getCurrentThresholdValue()}%</span>
							</div>
							<div className="text-vscode-descriptionForeground text-sm mt-1">
								{selectedThresholdProfile === "default"
									? t("settings:contextManagement.condensingThreshold.defaultDescription", {
											threshold: autoCondenseContextPercent,
										})
									: t("settings:contextManagement.condensingThreshold.profileDescription")}
							</div>
						</div>
					</div>
				)}
			</Section>

			{/* C16.01 (2026-10-24): Context Budget Awareness */}
			<Section>
				<SectionHeader
					description={t("settings:contextBudget.sectionHint")}
				>
					{t("settings:contextBudget.sectionTitle")}
				</SectionHeader>

				{/* Master toggle */}
				<SearchableSetting
					settingId="context-budget-enabled"
					section="contextManagement"
					label={t("settings:contextBudget.enabled")}>
					<VSCodeCheckbox
						checked={contextBudget?.enabled ?? true}
						onChange={(e) => updateContextBudget({ enabled: (e as any).target.checked })}>
						<span>{t("settings:contextBudget.enabled")}</span>
					</VSCodeCheckbox>
				</SearchableSetting>

				{contextBudget?.enabled !== false && (
					<div className="flex flex-col gap-4 mt-2">
						{/* Level toggles */}
						<div>
							<p className="text-vscode-descriptionForeground text-sm mb-2">
								{t("settings:contextBudget.levels")}
							</p>
							<div className="flex flex-col gap-1 ml-2">
								<VSCodeCheckbox
									checked={contextBudget?.init ?? true}
									onChange={(e) => updateContextBudget({ init: (e as any).target.checked })}>
									<span className="text-sm">{t("settings:contextBudget.initLevel")}</span>
								</VSCodeCheckbox>
								<VSCodeCheckbox
									checked={contextBudget?.mid ?? true}
									onChange={(e) => updateContextBudget({ mid: (e as any).target.checked })}>
									<span className="text-sm">{t("settings:contextBudget.midLevel")}</span>
								</VSCodeCheckbox>
								<VSCodeCheckbox
									checked={contextBudget?.high ?? true}
									onChange={(e) => updateContextBudget({ high: (e as any).target.checked })}>
									<span className="text-sm">{t("settings:contextBudget.highLevel")}</span>
								</VSCodeCheckbox>
							</div>
						</div>

						{/* Templates */}
						<div>
							<p className="text-vscode-descriptionForeground text-sm mb-1">
								{t("settings:contextBudget.templates")}
							</p>
							<p className="text-vscode-descriptionForeground text-xs mb-3 opacity-70">
								{t("settings:contextBudget.variablesHint")}
							</p>

							<div className="flex flex-col gap-3">
								<div>
									<label className="text-sm mb-1 block">
										{t("settings:contextBudget.initLabel")}
									</label>
									<VSCodeTextArea
										value={contextBudget?.initMessage ?? DEFAULT_CONTEXT_BUDGET.initMessage}
										onInput={(e: any) => updateContextBudget({ initMessage: e.target.value })}
										rows={2}
										style={{ width: "100%" }}
									/>
								</div>

								<div>
									<label className="text-sm mb-1 block">
										{t("settings:contextBudget.midLabel")}
									</label>
									<VSCodeTextArea
										value={contextBudget?.midMessage ?? DEFAULT_CONTEXT_BUDGET.midMessage}
										onInput={(e: any) => updateContextBudget({ midMessage: e.target.value })}
										rows={2}
										style={{ width: "100%" }}
									/>
								</div>

								<div>
									<label className="text-sm mb-1 block">
										{t("settings:contextBudget.highLabel")}
									</label>
									<VSCodeTextArea
										value={contextBudget?.highMessage ?? DEFAULT_CONTEXT_BUDGET.highMessage}
										onInput={(e: any) => updateContextBudget({ highMessage: e.target.value })}
										rows={3}
										style={{ width: "100%" }}
									/>
								</div>
							</div>

							{/* Reset button */}
							<div className="mt-2">
								<Button
									variant="outline"
									size="sm"
									onClick={() =>
										updateContextBudget({
											initMessage: DEFAULT_CONTEXT_BUDGET.initMessage,
											midMessage: DEFAULT_CONTEXT_BUDGET.midMessage,
											highMessage: DEFAULT_CONTEXT_BUDGET.highMessage,
										})
									}>
									{t("settings:contextBudget.resetDefaults")}
								</Button>
							</div>
						</div>
					</div>
				)}
			</Section>
		</div>
	)
}
