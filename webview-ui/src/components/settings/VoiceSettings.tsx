import { HTMLAttributes } from "react"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Input } from "@src/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"

/**
 * Voz (2026-10-11): endpoint Whisper para entrada por voz.
 *
 * El usuario configura la URL de un servidor Whisper compatible (formato OpenAI).
 * Si el campo se deja vacío, la entrada por voz está deshabilitada (el botón
 * de micrófono se oculta del chat).
 *
 * Reutiliza el mecanismo de autoguardado estándar de SettingsView:
 *   setCachedStateField → marca isChangeDetected → botón "Guardar" →
 *   handleSubmit (updatedSettings) → updateSettings → contextProxy.setValue.
 *
 * Persistencia: se guarda en el estado global de la extensión (`whisperUrl`).
 */

type VoiceSettingsProps = HTMLAttributes<HTMLDivElement> & {
	whisperUrl?: string | null
	setCachedStateField: SetCachedStateField<"whisperUrl">
}

export const VoiceSettings = ({ whisperUrl, setCachedStateField, className, ...props }: VoiceSettingsProps) => {
	const { t } = useAppTranslation()

	const handleUrlChange = (value: string) => {
		// Guardamos vacío ("" → null en handleSubmit) para que la entrada
		// por voz se deshabilite cuando el usuario lo limpia.
		setCachedStateField("whisperUrl", value.trim() || undefined)
	}

	return (
		<div className={className} {...props}>
			<SectionHeader section="voice" description={t("settings:voice.sectionHint")}>
				{t("settings:voice.section")}
			</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="whisper-url"
					section="voice"
					label={t("settings:voice.urlLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:voice.urlHint")}</p>
					<div className="flex flex-col gap-1 mt-2 max-w-sm">
						<Input
							data-testid="voice-whisper-url"
							value={whisperUrl ?? ""}
							placeholder={t("settings:voice.urlPlaceholder")}
							onChange={(e) => handleUrlChange(e.target.value)}
						/>
					</div>
					<p className="text-vscode-descriptionForeground text-xs mt-1">
						{t("settings:voice.urlEmptyNote")}
					</p>
				</SearchableSetting>
			</Section>
		</div>
	)
}
