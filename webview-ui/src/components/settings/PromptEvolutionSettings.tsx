import { HTMLAttributes } from "react"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"
import { cn } from "@/lib/utils"
import { vscode } from "@/utils/vscode"
import { Input } from "@/components/ui"
import { SetCachedStateField } from "./types"
import { SectionHeader } from "./SectionHeader"

// C25.01 (2026-11-07): Agent Evolution — durable system-prompt directives.
// Shape mirrors the Zod-inferred GlobalSettings["promptEvolution"].
type PromptEvolutionEntry = {
	section: string
	title: string
	instruction: string
	rationale: string
}
type PromptEvolutionSetting = {
	enabled: boolean
	maxTokens?: number
	entries: PromptEvolutionEntry[]
}

type PromptEvolutionSettingsProps = HTMLAttributes<HTMLDivElement> & {
	promptEvolution?: PromptEvolutionSetting
	setCachedStateField: SetCachedStateField<"promptEvolution">
}

/**
 * C25.01 (2026-11-07): Agent Evolution (Evolución del agente) settings.
 * Toggle (opt-in) + token budget. Lists the user-approved durable directives
 * with per-entry remove and a "clear all" action. Approvals/rejections happen
 * in the chat card (PromptEvolutionCard); here the user manages the approved
 * set. Persists via updateSettings + local cached state.
 */
export const PromptEvolutionSettings = ({ promptEvolution, setCachedStateField, className, ...props }: PromptEvolutionSettingsProps) => {
	const { t } = useAppTranslation()

	const current: PromptEvolutionSetting = {
		enabled: promptEvolution?.enabled ?? false,
		maxTokens: promptEvolution?.maxTokens,
		entries: promptEvolution?.entries ?? [],
	}

	const persist = (next: PromptEvolutionSetting) => {
		setCachedStateField("promptEvolution", next)
		vscode.postMessage({ type: "updateSettings", updatedSettings: { promptEvolution: next } })
	}

	const onToggle = (e: any) => {
		persist({ ...current, enabled: e.target.checked })
	}

	const onMaxTokensChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const raw = parseInt(e.currentTarget.value, 10)
		const next = Number.isFinite(raw) && raw >= 200 ? raw : undefined
		persist({ ...current, maxTokens: next })
	}

	const removeEntry = (idx: number) => {
		persist({ ...current, entries: current.entries.filter((_, i) => i !== idx) })
	}

	const clearAll = () => {
		persist({ ...current, entries: [] })
	}

	const entries = current.entries ?? []

	return (
		<div className={cn("flex flex-col gap-4", className)} {...props}>
			<SectionHeader section="promptEvolution" description={t("settings:promptEvolution.description")}>
				{t("settings:sections.promptEvolution")}
			</SectionHeader>

			<div className="flex items-center justify-between gap-4 px-2">
				<div className="flex flex-col gap-0.5">
					<label>{t("settings:promptEvolution.enabled")}</label>
					<span className="text-xs opacity-70">{t("settings:promptEvolution.enabledHint")}</span>
				</div>
				<VSCodeCheckbox checked={current.enabled ?? false} onChange={onToggle} />
			</div>

			{current.enabled && (
				<>
					<div className="flex flex-col gap-1.5 px-2">
						<label>{t("settings:promptEvolution.maxTokens")}</label>
						<span className="text-xs opacity-70">{t("settings:promptEvolution.maxTokensHint")}</span>
						<Input
							type="number"
							min={200}
							step={100}
							value={current.maxTokens ?? 2000}
							onChange={onMaxTokensChange}
						/>
					</div>

					<div className="flex flex-col gap-2 px-2">
						<div className="flex items-center justify-between">
							<span className="text-xs opacity-70">
								{t("settings:promptEvolution.entriesCount", { count: entries.length })}
							</span>
							{entries.length > 0 && (
								<button
									onClick={clearAll}
									className="text-xs text-left underline opacity-70 hover:opacity-100"
								>
									{t("settings:promptEvolution.clearAll")}
								</button>
							)}
						</div>

						{entries.length === 0 ? (
							<p className="text-xs opacity-60">{t("settings:promptEvolution.noEntries")}</p>
						) : (
							<ul className="flex flex-col gap-2">
								{entries.map((entry, idx) => (
									<li
										key={`${entry.section}-${entry.title}-${idx}`}
										className="rounded border border-vscode-widget-border bg-vscode-editor-background p-2 flex items-start justify-between gap-2"
									>
										<div className="flex flex-col gap-0.5 min-w-0">
											<span className="text-[10px] uppercase tracking-wide opacity-60">{entry.section}</span>
											<span className="text-sm font-medium break-words">{entry.title}</span>
											<span className="text-xs opacity-80 break-words">{entry.instruction}</span>
											<span className="text-[11px] italic opacity-60 break-words">{entry.rationale}</span>
										</div>
										<button
											onClick={() => removeEntry(idx)}
											className="text-xs opacity-60 hover:opacity-100 shrink-0"
											style={{
												background: "var(--rencode-button-secondary-background, transparent)",
												border: "1px solid var(--rencode-button-secondary-border, transparent)",
												color: "var(--rencode-button-foreground)",
												borderRadius: "4px",
												padding: "1px 6px",
											}}
										>
											{t("settings:promptEvolution.remove")}
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				</>
			)}
		</div>
	)
}
