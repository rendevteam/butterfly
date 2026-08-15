// C6.01 (2026-08-15): Availability toggle for web tools (search_web + fetch_url)
import React, { useCallback } from "react"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"

interface WebSearchSettingsControlProps {
	webSearchEnabled?: boolean
	onChange: (field: "webSearchEnabled", value: any) => void
}

export const WebSearchSettingsControl: React.FC<WebSearchSettingsControlProps> = ({
	webSearchEnabled = true,
	onChange,
}) => {
	const { t } = useAppTranslation()

	const handleWebSearchEnabledChange = useCallback(
		(e: any) => {
			onChange("webSearchEnabled", e.target.checked)
		},
		[onChange],
	)

	return (
		<div className="flex flex-col gap-1">
			<div>
				<VSCodeCheckbox checked={webSearchEnabled} onChange={handleWebSearchEnabledChange}>
					<span className="font-medium">{t("settings:advanced.webSearch.label")}</span>
				</VSCodeCheckbox>
				<div className="text-vscode-descriptionForeground text-sm">
					{t("settings:advanced.webSearch.description")}
				</div>
			</div>
		</div>
	)
}
