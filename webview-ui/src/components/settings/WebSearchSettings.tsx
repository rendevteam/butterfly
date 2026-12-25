import { HTMLAttributes } from "react"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Input } from "@src/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"

/**
 * Búsqueda Web (2026-10-10): motor SearXNG configurable.
 *
 * La herramienta `search_web` consultaba un motor SearXNG hardcodeado en el núcleo
 * (`https://searxng.rendev.cl`). Esta sección lo convierte en una opción configurable
 * de la interfaz: el usuario define la URL base de su endpoint SearXNG.
 *
 * Reutiliza el mecanismo de autoguardado estándar de SettingsView:
 *   setCachedStateField → marca isChangeDetected → botón "Guardar" →
 *   handleSubmit (updatedSettings) → updateSettings → contextProxy.setValue.
 *
 * Persistencia: se guarda en el estado global de la extensión (`searxngUrl`).
 * Si el campo se deja vacío, la herramienta cae en `DEFAULT_SEARXNG_URL`
 * (comportamiento anterior).
 */

type WebSearchSettingsProps = HTMLAttributes<HTMLDivElement> & {
	searxngUrl?: string | null
	setCachedStateField: SetCachedStateField<"searxngUrl">
}

export const WebSearchSettings = ({ searxngUrl, setCachedStateField, className, ...props }: WebSearchSettingsProps) => {
	const { t } = useAppTranslation()

	const handleUrlChange = (value: string) => {
		// Guardamos vacío ("" → null en handleSubmit) para que la herramienta
		// use el endpoint predeterminado cuando el usuario lo limpia.
		setCachedStateField("searxngUrl", value.trim() || undefined)
	}

	return (
		<div className={className} {...props}>
			<SectionHeader section="webSearch" description={t("settings:webSearch.sectionHint")}>
				{t("settings:webSearch.section")}
			</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="searxng-url"
					section="webSearch"
					label={t("settings:webSearch.urlLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:webSearch.urlHint")}</p>
					<div className="flex flex-col gap-1 mt-2 max-w-sm">
						<Input
							data-testid="web-search-searxng-url"
							value={searxngUrl ?? ""}
							placeholder={t("settings:webSearch.urlPlaceholder")}
							onChange={(e) => handleUrlChange(e.target.value)}
						/>
					</div>
					<p className="text-vscode-descriptionForeground text-xs mt-1">
						{t("settings:webSearch.urlEmptyNote")}
					</p>
				</SearchableSetting>
			</Section>
		</div>
	)
}
