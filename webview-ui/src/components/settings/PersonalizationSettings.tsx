import { useMemo, useState } from "react"
import { HTMLAttributes } from "react"

import {
	DEFAULT_AGENT_NAME,
	AGENT_BORDER_COLORS,
	type AgentBorderColor,
	CHAT_MOTION_PRESETS,
	type ChatMotionPreset,
	CHAT_THREAD_STYLES,
	type ChatThreadStyle,
	DEFAULT_CHAT_THREAD_STYLE,
} from "@ren-code/types"
import { AGENT_ICON_PALETTE, AgentIcon, type AgentIconName } from "../chat/AgentIcon"
import type { ExtensionStateContextType } from "@src/context/ExtensionStateContext"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Input } from "@src/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"
import { AnimatedEllipsis } from "@src/components/chat/AnimatedEllipsis"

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

/** C39.05 (2026-12-26): names of the thread line shapes. */
const THREAD_STYLE_LABELS: Record<ChatThreadStyle, string> = {
	plain: "settings:personalization.threadPlain",
	branch: "settings:personalization.threadBranch",
	dots: "settings:personalization.threadDots",
	dot: "settings:personalization.threadDot",
	glow: "settings:personalization.threadGlow",
	descend: "settings:personalization.threadDescend",
	fade: "settings:personalization.threadFade",
	bar: "settings:personalization.threadBar",
	halo: "settings:personalization.threadHalo",
}

type PersonalizationSettingsProps = HTMLAttributes<HTMLDivElement> & {
	agentName?: string | null
	agentIcon?: string | null
	agentColor?: string | null
	// C21.02 (2026-11-02): Motion preset
	chatMotion?: string | null
	// C39.05 (2026-12-26): Shape of the thread line
	chatThreadStyle?: string | null
	setCachedStateField: SetCachedStateField<keyof ExtensionStateContextType>
}

export const PersonalizationSettings = ({
	agentName,
	agentIcon,
	agentColor,
	chatMotion,
	chatThreadStyle,
	setCachedStateField,
	...props
}: PersonalizationSettingsProps) => {
	const { t } = useAppTranslation()

	const [icon, setIcon] = useState<AgentIconName | "">((agentIcon as AgentIconName) ?? "")
	const [color, setColor] = useState<AgentBorderColor | "">((agentColor as AgentBorderColor) ?? "")
	const [motion, setMotion] = useState<ChatMotionPreset | "">(
		(chatMotion as ChatMotionPreset) ?? ""
	)
	const effectiveMotion = motion || "calm"

	const handleMotionSelect = (m: ChatMotionPreset) => {
		setMotion(m)
		setCachedStateField("chatMotion", m === "calm" ? undefined : m)
	}
	const effectiveThreadStyle = chatThreadStyle || DEFAULT_CHAT_THREAD_STYLE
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
											? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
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
												? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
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
	
					{/* C21.02 (2026-11-02): Estilo de movimiento (motion framework) */}
					<SearchableSetting settingId="chatMotion" section="personalization" label={t("settings:personalization.motionLabel")}>
						<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.motionHint")}</p>
						<div className="flex flex-wrap gap-2 mt-2">
							{CHAT_MOTION_PRESETS.map((preset) => {
								const isSelected = effectiveMotion === preset
								const labelKey = `settings:personalization.motion${preset.charAt(0).toUpperCase()}${preset.slice(1)}` as const
								const descKey = `settings:personalization.motion${preset.charAt(0).toUpperCase()}${preset.slice(1)}Desc` as const
								return (
									<button
										key={preset}
										type="button"
										data-testid={`personalization-motion-${preset}`}
										onClick={() => handleMotionSelect(preset)}
										className={`cursor-pointer flex flex-col items-start gap-0.5 rounded-md px-3 py-2 text-xs transition-colors border ${
											isSelected
												? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
												: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
										}`}>
										<span className="font-semibold">{t(labelKey)}</span>
										<span className="text-vscode-descriptionForeground text-[11px]">{t(descKey)}</span>
									</button>
								)
							})}
						</div>
					</SearchableSetting>
	
					{/* Vista previa — C21.02: live motion preview (staggered) */}
					<div className="flex flex-col gap-2 mt-2">
						<p className="text-sm font-semibold m-0">{t("settings:personalization.previewLabel")}</p>
						{/* data-motion local: activa los tokens CSS del preset en la preview */}
						<div
							data-motion={effectiveMotion === "calm" ? undefined : effectiveMotion}
							className="flex flex-col gap-2 rounded-lg border border-[var(--vscode-panel-border)] bg-[var(--vscode-textCodeBlock-background)] p-3 max-w-md overflow-hidden">
							{/* key fuerza remount al cambiar preset → dispara animaciones con stagger */}
							<div key={effectiveMotion} className="flex flex-col gap-2">
								{[
									{ delay: 0, content: (
										<div className="flex items-center gap-2">
											<AgentIcon
												name={effectiveIcon}
												className="size-4"
												style={{ color: COLOR_SWATCHES[effectiveColor].swatch }}
												aria-hidden
											/>
											<span className="font-bold">{effectiveName}</span>
										</div>
									)},
									{ delay: 150, content: <AnimatedEllipsis text={preview("chat:fileOperations.wantsToRead")} /> },
									{ delay: 300, content: <AnimatedEllipsis text={preview("chat:fileOperations.wantsToEdit")} /> },
								].map((item, i) => (
									<div
										key={i}
										className="text-sm m-0 text-vscode-foreground ren-motion-enter"
										style={{ animationDelay: effectiveMotion === "calm" ? "0ms" : `${item.delay}ms` }}>
										{item.content}
									</div>
								))}
							</div>
						</div>
					</div>

					{/* C39.05 (2026-12-26): Forma del hilo conductor. Cada opción se dibuja con el mismo
					    estilo del chat: data-thread en la muestra activa sus variables CSS. */}
					<SearchableSetting
						settingId="chatThreadStyle"
						section="personalization"
						label={t("settings:personalization.threadLabel")}>
						<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.threadHint")}</p>
						<div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2 mt-2 max-w-md">
							{CHAT_THREAD_STYLES.map((style) => {
								const isSelected = effectiveThreadStyle === style
								return (
									<button
										key={style}
										type="button"
										data-testid={`personalization-thread-${style}`}
										aria-pressed={isSelected}
										onClick={() =>
											setCachedStateField(
												"chatThreadStyle",
												style === DEFAULT_CHAT_THREAD_STYLE ? undefined : style,
											)
										}
										className={`cursor-pointer flex flex-col gap-2 rounded-md px-3 py-2 text-xs text-left transition-colors border ${
											isSelected
												? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
												: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
										}`}>
										{/* Mismas medidas que una fila del chat: ícono y título, 10px y el contenido */}
										<span data-thread={style} className="block w-full" aria-hidden>
											<span className="flex items-center gap-2.5 mb-2.5">
												<AgentIcon name={effectiveIcon} className="rencode-chatrow-icon" />
												<span className="w-1/2 h-1 rounded-full bg-vscode-foreground opacity-60" />
											</span>
											<span className="rencode-border-l flex flex-col justify-between h-12 ml-2 pl-4 py-1">
												{["w-full", "w-11/12", "w-full", "w-3/5"].map((width, i) => (
													<span
														key={i}
														className={`${width} h-1 rounded-full bg-vscode-foreground opacity-20`}
													/>
												))}
											</span>
										</span>
										<span>{t(THREAD_STYLE_LABELS[style])}</span>
									</button>
								)
							})}
						</div>
					</SearchableSetting>
				</div>
			</Section>
		</div>
	)
}

export default PersonalizationSettings
