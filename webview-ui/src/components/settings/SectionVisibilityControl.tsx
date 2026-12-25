// C27.01 (2026-11-11): Modo Lite — control de visibilidad de secciones.
// C27.02 (2026-11-12): No colapsable, siempre visible, con íconos de sección.
//
// Vive dentro de la pestaña UI (casa de consistencia visual). Expone:
//   - preset liteModePreset (batch "ocultar todo el avanzado")
//   - reset (vuelve a gobernar el catálogo)
//   - override por sección (control absoluto del usuario)
//
// Auto-populado de `sectionNames` (fuente canónica). Una nueva sección
// aparece sola con su ícono del catálogo y su override.

import { SlidersHorizontal } from "lucide-react"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import type { SectionName } from "./sectionCatalog"
import { sectionIcons } from "./sectionIcons"

type SectionVisibilityControlProps = {
	liteModePreset: boolean
	sections: SectionName[]
	getEffectiveSectionVisibility: (section: SectionName) => boolean
	onApplyOverride: (section: SectionName, visible: boolean) => void
	onApplyPreset: (apply: boolean) => void
	onReset: () => void
}

export const SectionVisibilityControl = ({
	liteModePreset,
	sections,
	getEffectiveSectionVisibility,
	onApplyOverride,
	onApplyPreset,
	onReset,
}: SectionVisibilityControlProps) => {
	const { t } = useAppTranslation()

	return (
		<div className="px-4 py-3 border-b border-vscode-settings-separator">
			{/* Header */}
			<div className="flex items-center gap-1.5 text-sm font-medium text-vscode-foreground mb-3">
				<SlidersHorizontal className="size-4" />
				{t("settings:sectionVisibilityControl.open")}
			</div>

			{/* Preset */}
			<div className="mb-3">
				<VSCodeCheckbox
					checked={liteModePreset}
					onChange={(e: any) => {
						const checked = e.target.checked === true
						onApplyPreset(checked)
					}}>
					{t("settings:liteModePreset.label")}
				</VSCodeCheckbox>
				<p className="text-vscode-descriptionForeground text-xs mt-1 ml-5">
					{t("settings:liteModePreset.description")}
				</p>
			</div>

			{/* Reset */}
			<button
				type="button"
				onClick={onReset}
				className="text-xs text-vscode-foreground hover:underline w-full text-left mb-3">
				{t("settings:sectionVisibilityControl.reset")}
			</button>

			{/* Per-section overrides — lista con íconos (mismo orden que el sidebar) */}
			<div className="space-y-1 pt-2 border-t border-vscode-settings-separator">
				{sections.map((s) => {
					const Icon = sectionIcons[s]
					const permanent = s === "ui"
					return (
						<div
							key={s}
							className="flex items-center gap-2"
							style={permanent ? { opacity: 0.5 } : undefined}>
							<Icon
								className="size-4 shrink-0"
								style={
									permanent
										? { color: "var(--vscode-descriptionForeground)" }
										: { color: "var(--rencode-color-settings-icon)" }
								}
							/>
							<VSCodeCheckbox
								checked={getEffectiveSectionVisibility(s)}
								disabled={permanent}
								onChange={(e: any) => {
									if (permanent) return
									const checked = e.target.checked === true
									onApplyOverride(s, checked)
								}}>
								{t(`settings:sections.${s}`)}
							</VSCodeCheckbox>
						</div>
					)
				})}
			</div>
		</div>
	)
}
