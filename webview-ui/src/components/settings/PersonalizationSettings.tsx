import { useMemo, useState } from "react"
import { HTMLAttributes } from "react"

import { DEFAULT_AGENT_NAME, AGENT_BORDER_COLORS, type AgentBorderColor } from "@ren-code/types"
import { AGENT_ICON_PALETTE, AgentIcon, type AgentIconName } from "../chat/AgentIcon"
import type { ExtensionStateContextType } from "@src/context/ExtensionStateContext"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Input } from "@src/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"

/**
 * C9.02 (2026-08-18): Personalización — editar nombre/icono del agente.
 * C19.02 (2026-10-26): Migrated from emoji palette to Lucide icon palette.
 *
 * Reutiliza el mecanismo de autoguardado estándar de SettingsView:
 *   setCachedStateField → marca isChangeDetected → botón "Guardar" →
 *   handleSubmit (updatedSettings) → updateSettings → contextProxy.setValue.
 */

/** C9.03b (2026-08-19) + C19.02 (2026-10-26): Swatches for the expanded palette. */
const COLOR_SWATCHES: Record<AgentBorderColor, { swatch: string; labelKey: string }> = {
	navy: { swatch: "#203285", labelKey: "settings:personalization.colorNavy" },
	mint: { swatch: "#06c79c", labelKey: "settings:personalization.colorMint" },
	cyan: { swatch: "#0e9894", labelKey: "settings:personalization.colorCyan" },
	coral: { swatch: "#e8457c", labelKey: "settings:personalization.colorCoral" },
	amber: { swatch: "#b45309", labelKey: "settings:personalization.colorAmber" },
	neutral: { swatch: "#6b7280", labelKey: "settings:personalization.colorNeutral" },
	steel: { swatch: "#4a6fa5", labelKey: "settings:personalization.colorSteel" },
	plum: { swatch: "#7c3aed", labelKey: "settings:personalization.colorPlum" },
	slate: { swatch: "#475569", labelKey: "settings:personalization.colorSlate" },
}

type PersonalizationSettingsProps = HTMLAttributes<HTMLDivElement> & {
	agentName?: string | null
	agentIcon?: string | null
	agentColor?: string | null
	setCachedStateField: SetCachedStateField<keyof ExtensionStateContextType>
}

export const PersonalizationSettings = ({
	agentName,
	agentIcon,
	agentColor,
	setCachedStateField,
	...props
}: PersonalizationSettingsProps) => {
	const { t } = useAppTranslation()

	const [icon, setIcon] = useState<AgentIconName | "">((agentIcon as AgentIconName) ?? "")
	const [color, setColor] = useState<AgentBorderColor | "">((agentColor as AgentBorderColor) ?? "")
	const effectiveName = agentName?.trim() || DEFAULT_AGENT_NAME
	const effectiveIcon = icon || "bot"
	const effectiveColor = color || "navy"

	const handleNameChange = (value: string) => {
		setCachedStateField("agentName", value.trim() || undefined)
	}

	const handleIconSelect = (i: AgentIconName) => {
		setIcon(i)
		setCachedStateField("agentIcon", i === "bot" ? undefined : i)
	}

	// C9.03 (2026-08-19): Color del hilo conductor
	const handleColorSelect = (c: AgentBorderColor) => {
		setColor(c)
		setCachedStateField("agentColor", c === "navy" ? undefined : c)
	}

	// Vista previa: resuelve {{agentName}} localmente para que se actualice al teclear.
	const preview = useMemo(
		() => (key: string) => t(key, { agentName: effectiveName }),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[effectiveName],
	)

	return (
		<div {...props}>
			<SectionHeader section="personalization" description={t("settings:personalization.sectionHint")}>
				{t("settings:personalization.section")}
			</SectionHeader>

			<Section>
				<div className="flex flex-col gap-4">

					{/* Nombre */}
					<SearchableSetting settingId="agentName" section="personalization" label={t("settings:personalization.nameLabel")}>
						<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.nameHint")}</p>
						<div className="flex flex-col gap-1 mt-2 max-w-xs">
							<Input
								data-testid="personalization-name"
								value={agentName ?? ""}
								placeholder={t("settings:personalization.namePlaceholder")}
								maxLength={24}
								onChange={(e) => handleNameChange(e.target.value)}
							/>
						</div>
					</SearchableSetting>

					{/* C19.02: Icon (was Emoji) */}
					<SearchableSetting settingId="agentIcon" section="personalization" label={t("settings:personalization.iconLabel")}>
						<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.iconHint")}</p>
						<div className="flex flex-wrap gap-1.5 mt-2">
							{AGENT_ICON_PALETTE.map((iconName) => (
								<button
									key={iconName}
									type="button"
									data-testid={`personalization-icon-${iconName}`}
									onClick={() => handleIconSelect(iconName)}
									className={`cursor-pointer rounded-md p-2 transition-colors border ${
										effectiveIcon === iconName
											? "border-[var(--rencode-color-ren)] bg-[var(--vscode-button-background)]/20"
											: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
									}`}>
									<AgentIcon name={iconName} className="size-5" />
								</button>
							))}
						</div>
					</SearchableSetting>

					{/* C9.03 (2026-08-19): Color del hilo conductor */}
					<SearchableSetting settingId="agentColor" section="personalization" label={t("settings:personalization.colorLabel")}>
						<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.colorHint")}</p>
						<div className="flex flex-wrap gap-2 mt-2">
							{AGENT_BORDER_COLORS.map((color) => {
								const swatch = COLOR_SWATCHES[color]
								const isSelected = effectiveColor === color
								return (
									<button
										key={color}
										type="button"
										data-testid={`personalization-color-${color}`}
										onClick={() => handleColorSelect(color)}
										className={`cursor-pointer flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors border ${
											isSelected
												? "border-[var(--rencode-color-ren)] bg-[var(--vscode-button-background)]/20"
												: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
										}`}>
										<span
											className="inline-block size-3 rounded-full border border-[var(--vscode-panel-border)]"
											style={{ backgroundColor: swatch.swatch }}
										/>
										<span>{t(swatch.labelKey)}</span>
									</button>
								)
							})}
						</div>
					</SearchableSetting>

					{/* Vista previa */}
					<div className="flex flex-col gap-2 mt-2">
						<p className="text-sm font-semibold m-0">{t("settings:personalization.previewLabel")}</p>
						<div className="flex flex-col gap-2 rounded-lg border border-[var(--vscode-panel-border)] bg-[var(--vscode-textCodeBlock-background)] p-3 max-w-md">
							<div className="flex items-center gap-2">
								<AgentIcon name={effectiveIcon} className="size-4" style={{ color: COLOR_SWATCHES[effectiveColor].swatch }} aria-hidden />
								<span className="font-bold">{effectiveName}</span>
							</div>
							<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToRead")}</p>
							<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToEdit")}</p>
						</div>
					</div>
				</div>
			</Section>
		</div>
	)
}

export default PersonalizationSettings
