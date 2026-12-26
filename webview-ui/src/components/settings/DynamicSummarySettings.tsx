import { HTMLAttributes } from "react"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"
import { cn } from "@/lib/utils"
import { vscode } from "@/utils/vscode"
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui"
import { SetCachedStateField } from "./types"
import { SectionHeader } from "./SectionHeader"

// C20.01 (2026-10-27): shape mirrors the Zod-inferred GlobalSettings["buildSummary"]
// (enabled is a concrete boolean via .default(false)); baseDir/detail are optional.
type BuildSummarySetting = {
	enabled: boolean
	baseDir?: string | null
	detail?: "concise" | "detailed"
}

type DynamicSummarySettingsProps = HTMLAttributes<HTMLDivElement> & {
	buildSummary?: BuildSummarySetting
	setCachedStateField: SetCachedStateField<"buildSummary">
}

/**
 * C20.01 (2026-10-27): Dynamic Summary (Resumen Dinámico) settings.
 * Toggle (opt-in), base directory (default ~/.butterfly/summaries/), and detail
 * level (concise | detailed). Persists via updateSettings + local cached state.
 */
export const DynamicSummarySettings = ({ buildSummary, setCachedStateField, className, ...props }: DynamicSummarySettingsProps) => {
	const { t } = useAppTranslation()

	const current: BuildSummarySetting = {
		enabled: buildSummary?.enabled ?? false,
		baseDir: buildSummary?.baseDir,
		detail: buildSummary?.detail,
	}

	const persist = (next: BuildSummarySetting) => {
		setCachedStateField("buildSummary", next)
		vscode.postMessage({ type: "updateSettings", updatedSettings: { buildSummary: next } })
	}

	const onToggle = (e: any) => {
		persist({ ...current, enabled: e.target.checked })
	}

	const onBaseDirChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.currentTarget.value
		persist({ ...current, baseDir: value.trim() ? value : null })
	}

	const onDetailChange = (value: string) => {
		persist({ ...current, detail: (value as "concise" | "detailed") || "concise" })
	}

	return (
		<div className={cn("flex flex-col gap-4", className)} {...props}>
			<SectionHeader section="buildSummary" description={t("settings:buildSummary.description")}>
				{t("settings:sections.buildSummary")}
			</SectionHeader>

			<div className="flex items-center justify-between gap-4 px-2">
				<div className="flex flex-col gap-0.5">
					<label>{t("settings:buildSummary.enabled")}</label>
					<span className="text-xs opacity-70">{t("settings:buildSummary.enabledHint")}</span>
				</div>
				<VSCodeCheckbox checked={current.enabled ?? false} onChange={onToggle} />
			</div>

			{current.enabled && (
				<>
					<div className="flex flex-col gap-1.5 px-2">
						<label>{t("settings:buildSummary.baseDir")}</label>
						<span className="text-xs opacity-70">{t("settings:buildSummary.baseDirHint")}</span>
						<Input value={current.baseDir ?? ""} onChange={onBaseDirChange} placeholder="~/.butterfly/summaries" />
					</div>

					<div className="flex items-center justify-between gap-4 px-2">
						<div className="flex flex-col gap-0.5">
							<label>{t("settings:buildSummary.detail")}</label>
							<span className="text-xs opacity-70">{t("settings:buildSummary.detailHint")}</span>
						</div>
						<Select value={current.detail ?? "concise"} onValueChange={onDetailChange}>
							<SelectTrigger className="w-40">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="concise">{t("settings:buildSummary.detailConcise")}</SelectItem>
								<SelectItem value="detailed">{t("settings:buildSummary.detailDetailed")}</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</>
			)}
		</div>
	)
}
