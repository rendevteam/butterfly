import { useCallback } from "react"

import { Checkbox } from "vscrui"
import { useAppTranslation } from "@/i18n/TranslationContext"

import {
	type AutocompleteSettings as AutocompleteSettingsSchema,
	DEFAULT_AUTOCOMPLETE_SETTINGS,
} from "@ren-code/types"

import { Input } from "@/components/ui"
import { SectionHeader } from "./SectionHeader"
import { Section } from "./Section"
import { SearchableSetting } from "./SearchableSetting"
import { AutocompleteModelPicker } from "./AutocompleteModelPicker"

type AutocompleteSettingsProps = {
	value: AutocompleteSettingsSchema | undefined
	onChange: (value: AutocompleteSettingsSchema) => void
}

/**
 * C7.01 (2026-08-16): Autocompletado — pestaña de Configuración.
 *
 * UI análoga a "Proveedores" (Proveedor de API fijo en OpenAI Compatible +
 * URL base + Clave API + Modelo), más opciones de comportamiento. Local-first:
 * el default apunta a Ollama. Todo el estado vive en
 * `cachedState.autocompleteSettings` y se persiste con el botón "Guardar"
 * (handleSubmit → updateSettings).
 */
export const AutocompleteSettings = ({ value, onChange }: AutocompleteSettingsProps) => {
	const { t } = useAppTranslation()

	const settings: Required<AutocompleteSettingsSchema> & {
		context: NonNullable<AutocompleteSettingsSchema["context"]>
	} = {
		...DEFAULT_AUTOCOMPLETE_SETTINGS,
		...value,
		context: { ...DEFAULT_AUTOCOMPLETE_SETTINGS.context, ...value?.context },
	}

	const update = useCallback(
		(partial: Partial<AutocompleteSettingsSchema>) => {
			onChange({ ...settings, ...partial })
		},
		[onChange, settings],
	)

	const updateContext = useCallback(
		(partial: Partial<NonNullable<AutocompleteSettingsSchema["context"]>>) => {
			onChange({ ...settings, context: { ...settings.context, ...partial } })
		},
		[onChange, settings],
	)

	return (
		<div>
			<SectionHeader section="autocomplete">{t("settings:sections.autocomplete")}</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="autocomplete-enabled"
					section="autocomplete"
					label={t("settings:autocomplete.enabled.label")}>
					<Checkbox
						checked={settings.enabled}
						// C7.01: el Checkbox de vscrui pasa un boolean, no un evento
						onChange={(checked: boolean) => update({ enabled: checked })}
						data-testid="autocomplete-enabled-checkbox">
						<span className="font-medium">{t("settings:autocomplete.enabled.label")}</span>
					</Checkbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:autocomplete.enabled.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="autocomplete-provider"
					section="autocomplete"
					label={t("settings:autocomplete.provider.label")}>
					<span className="block font-medium mb-1">{t("settings:autocomplete.provider.label")}</span>
					<Input
						value={t("settings:autocomplete.provider.fixed")}
						disabled
						data-testid="autocomplete-provider-field"
					/>
				</SearchableSetting>

				<SearchableSetting
					settingId="autocomplete-base-url"
					section="autocomplete"
					label={t("settings:autocomplete.baseUrl.label")}>
					<span className="block font-medium mb-1">{t("settings:autocomplete.baseUrl.label")}</span>
					<Input
						type="text"
						value={settings.baseUrl}
						placeholder={DEFAULT_AUTOCOMPLETE_SETTINGS.baseUrl}
						onInput={(e: any) => update({ baseUrl: e.target.value })}
						data-testid="autocomplete-base-url-input"
					/>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:autocomplete.baseUrl.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="autocomplete-api-key"
					section="autocomplete"
					label={t("settings:autocomplete.apiKey.label")}>
					<span className="block font-medium mb-1">{t("settings:autocomplete.apiKey.label")}</span>
					<Input
						type="password"
						value={settings.apiKey}
						placeholder={t("settings:autocomplete.apiKey.placeholder")}
						onInput={(e: any) => update({ apiKey: e.target.value })}
						data-testid="autocomplete-api-key-input"
					/>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:autocomplete.apiKey.description")}
					</div>
				</SearchableSetting>

				<SearchableSetting
					settingId="autocomplete-model"
					section="autocomplete"
					label={t("settings:autocomplete.model.label")}>
					<span className="block font-medium mb-1">{t("settings:autocomplete.model.label")}</span>
					{/* C7.01 (2026-08-16): selector "inteligente" — lista los modelos de {baseUrl}/models */}
					<AutocompleteModelPicker
						modelId={settings.modelId}
						onModelChange={(modelId) => update({ modelId })}
						baseUrl={settings.baseUrl}
						apiKey={settings.apiKey}
					/>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:autocomplete.model.description")}
					</div>
				</SearchableSetting>
			</Section>

			<SectionHeader>{t("settings:autocomplete.context.title")}</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="autocomplete-recent-messages"
					section="autocomplete"
					label={t("settings:autocomplete.context.recentMessages.label")}>
					<Checkbox
						checked={settings.context.includeRecentMessages}
						// C7.01: el Checkbox de vscrui pasa un boolean, no un evento
						onChange={(checked: boolean) => updateContext({ includeRecentMessages: checked })}
						data-testid="autocomplete-recent-messages-checkbox">
						<span className="font-medium">
							{t("settings:autocomplete.context.recentMessages.label")}
						</span>
					</Checkbox>
					<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
						{t("settings:autocomplete.context.recentMessages.description")}
					</div>

					{settings.context.includeRecentMessages && (
						<>
							<span className="block font-medium mb-1">
								{t("settings:autocomplete.context.recentMessageCount.label")}
							</span>
							<Input
								type="number"
								min={1}
								max={10}
								pattern="[0-9]*"
								value={String(settings.context.recentMessageCount)}
								onInput={(e: any) => {
									const n = parseInt(e.target.value, 10)
									if (!isNaN(n)) {
										updateContext({ recentMessageCount: Math.min(10, Math.max(1, n)) })
									}
								}}
								data-testid="autocomplete-recent-message-count-input"
							/>
							<div className="text-vscode-descriptionForeground text-sm mt-1 mb-3">
								{t("settings:autocomplete.context.recentMessageCount.description")}
							</div>

							<span className="block font-medium mb-1">
								{t("settings:autocomplete.context.recentMessageMaxChars.label")}
							</span>
							<Input
								type="number"
								min={100}
								max={4000}
								pattern="[0-9]*"
								value={String(settings.context.recentMessageMaxChars)}
								onInput={(e: any) => {
									const n = parseInt(e.target.value, 10)
									if (!isNaN(n)) {
										updateContext({ recentMessageMaxChars: Math.min(4000, Math.max(100, n)) })
									}
								}}
								data-testid="autocomplete-recent-message-max-chars-input"
							/>
							<div className="text-vscode-descriptionForeground text-sm mt-1">
								{t("settings:autocomplete.context.recentMessageMaxChars.description")}
							</div>
						</>
					)}
				</SearchableSetting>
			</Section>
		</div>
	)
}
