import { useMemo, useState } from "react"
import { HTMLAttributes } from "react"
import { Sparkles } from "lucide-react"

import { DEFAULT_AGENT_NAME, AGENT_BORDER_COLORS, type AgentBorderColor } from "@ren-code/types"
import type { ExtensionStateContextType } from "@src/context/ExtensionStateContext"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Input } from "@src/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SearchableSetting } from "./SearchableSetting"

/**
 * C9.02 (2026-08-18): Personalización — editar nombre/emoji del agente.
 *
 * Reutiliza el mecanismo de autoguardado estándar de SettingsView:
 *   setCachedStateField → marca isChangeDetected → botón "Guardar" →
 *   handleSubmit (updatedSettings) → updateSettings → contextProxy.setValue.
 *
 * El `TranslationProvider` re-inyecta `defaultVariables` al cambiar
 * `extensionState.agentName`, por lo que los mensajes del chat se
 * actualizan al re-hidratar el estado (sin remount).
 *
 * Ver ciclo9/c9.02-personalization.md.
 */

/** Paleta curada (siempre válida). Mismos emojis que AgentNamingStep. */
const EMOJI_PALETTE = ["🦎", "🚀", "🤖", "🧠", "🐙", "⚡", "🎯", "🛠️", "🔮", "🐉", "✨", "🌟"]

/** C9.03b (2026-08-19): Muestra visual de cada acento (hex light, solo para el swatch). */
const COLOR_SWATCHES: Record<AgentBorderColor, { swatch: string; labelKey: string }> = {
	navy: { swatch: "#203285", labelKey: "settings:personalization.colorNavy" },
	mint: { swatch: "#06c79c", labelKey: "settings:personalization.colorMint" },
	cyan: { swatch: "#0e9894", labelKey: "settings:personalization.colorCyan" },
	coral: { swatch: "#e8457c", labelKey: "settings:personalization.colorCoral" },
	amber: { swatch: "#b45309", labelKey: "settings:personalization.colorAmber" },
}

/** Detecta al menos un emoji (Extended_Pictographic) con tope de longitud. */
const EMOJI_REGEX = /\p{Extended_Pictographic}/u
const isValidEmoji = (value: string): boolean => {
	const trimmed = value.trim()
	if (!trimmed) return false
	if (Array.from(trimmed).length > 4) return false
	return EMOJI_REGEX.test(trimmed)
}

type PersonalizationSettingsProps = HTMLAttributes<HTMLDivElement> & {
	agentName?: string | null
	agentEmoji?: string | null
	agentColor?: string | null
	setCachedStateField: SetCachedStateField<keyof ExtensionStateContextType>
}

export const PersonalizationSettings = ({
	agentName,
	agentEmoji,
	agentColor,
	setCachedStateField,
	...props
}: PersonalizationSettingsProps) => {
	const { t } = useAppTranslation()

	const [emoji, setEmoji] = useState<string>(agentEmoji ?? "")
	const [customEmoji, setCustomEmoji] = useState<string>(
		agentEmoji && !EMOJI_PALETTE.includes(agentEmoji) ? agentEmoji : "",
	)

	const effectiveName = agentName?.trim() || DEFAULT_AGENT_NAME
	const selectedEmoji = emoji || customEmoji
	const effectiveEmoji = selectedEmoji && isValidEmoji(selectedEmoji) ? selectedEmoji.trim() : ""
	const customInvalid = customEmoji.trim().length > 0 && !isValidEmoji(customEmoji)

	const handleNameChange = (value: string) => {
		setCachedStateField("agentName", value.trim() || undefined)
	}

	const handleEmojiSelect = (e: string) => {
		setEmoji(e)
		setCustomEmoji("")
		setCachedStateField("agentEmoji", e)
	}

	const handleCustomEmojiChange = (value: string) => {
		setCustomEmoji(value)
		setEmoji("")
		const valid = value.trim() && isValidEmoji(value) ? value.trim() : undefined
		setCachedStateField("agentEmoji", valid)
	}

	const handleSkipEmoji = () => {
		setEmoji("")
		setCustomEmoji("")
		setCachedStateField("agentEmoji", undefined)
	}

	// C9.03 (2026-08-19): Color del hilo conductor
	const handleColorSelect = (color: AgentBorderColor) => {
		setCachedStateField("agentColor", color === "navy" ? undefined : color)
	}

	// Vista previa: resuelve {{agentName}} localmente para que se actualice al teclear.
	const preview = useMemo(
		() => (key: string) => t(key, { agentName: effectiveName }),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[effectiveName],
	)

	return (
		<Section {...props}>
			<div className="flex flex-col gap-4 pt-2">
				<div className="flex items-center gap-2">
					<Sparkles className="size-6 text-[var(--rencode-color-ren)]" strokeWidth={1.5} />
					<h2 className="m-0 rencode-settings-section-title">{t("settings:personalization.section")}</h2>
				</div>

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

				{/* Emoji */}
				<SearchableSetting settingId="agentEmoji" section="personalization" label={t("settings:personalization.emojiLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.emojiHint")}</p>
					<div className="flex flex-col gap-2 mt-2">
						<div className="flex flex-wrap gap-1.5">
							{EMOJI_PALETTE.map((e) => (
								<button
									key={e}
									type="button"
									data-testid={`personalization-emoji-${e}`}
									onClick={() => handleEmojiSelect(e)}
									className={`cursor-pointer text-xl leading-none rounded-md p-2 transition-colors border ${
										emoji === e && !customEmoji
											? "border-[var(--rencode-color-ren)] bg-[var(--vscode-button-background)]/20"
											: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
									}`}>
									{e}
								</button>
							))}
						</div>
						<div className="flex flex-col gap-1 max-w-xs">
							<Input
								data-testid="personalization-emoji-custom"
								value={customEmoji}
								placeholder={t("settings:personalization.emojiCustomPlaceholder")}
								maxLength={4}
								onChange={(e) => handleCustomEmojiChange(e.target.value)}
							/>
							{customInvalid && (
								<p className="text-xs text-[var(--vscode-errorForeground)] m-0">
									{t("settings:personalization.emojiCustomInvalid")}
								</p>
							)}
							<button
								type="button"
								data-testid="personalization-skip-emoji"
								onClick={handleSkipEmoji}
								className="cursor-pointer self-start bg-transparent border-none p-0 text-xs text-vscode-descriptionForeground hover:underline mt-1">
								{t("settings:personalization.skipEmoji")}
							</button>
						</div>
					</div>
				</SearchableSetting>

				{/* C9.03 (2026-08-19): Color del hilo conductor */}
				<SearchableSetting settingId="agentColor" section="personalization" label={t("settings:personalization.colorLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:personalization.colorHint")}</p>
					<div className="flex flex-wrap gap-2 mt-2">
						{AGENT_BORDER_COLORS.map((color) => {
							const swatch = COLOR_SWATCHES[color]
							const isSelected = (agentColor ?? "navy") === color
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
							<span className="rencode-chatrow-icon" aria-hidden>
								<Sparkles strokeWidth={1.5} />
							</span>
							<span className="font-bold">
								{effectiveName}
								{effectiveEmoji ? ` ${effectiveEmoji}` : ""}
							</span>
						</div>
						<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToRead")}</p>
						<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToEdit")}</p>
					</div>
				</div>
			</div>
		</Section>
	)
}
