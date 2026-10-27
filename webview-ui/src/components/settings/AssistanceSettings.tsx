import { HTMLAttributes } from "react"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Input,
} from "@/components/ui"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"

/**
 * C17.01 (2026-10-25): Asistencia en paralelo.
 *
 * Permite al modelo principal delegar side-quests a un modelo secundario
 * OpenAI-compatible que corre en paralelo. El modelo secundario se selecciona
 * como un PERFIL de provider (el mismo abanico de modelos del selector principal):
 * el usuario crea un perfil (p. ej. "Tonto" → OpenAI Compatible → URL del modelo
 * pequeño) en la pestaña "Proveedores" y aquí elige ese perfil como default.
 *
 * La herramienta `ask_for_assistance` solo se expone al modelo cuando `enabled`
 * está activo Y hay un `defaultProfile` configurado (ver build-tools.ts).
 *
 * Reutiliza el mecanismo de autoguardado estándar de SettingsView.
 * Persistencia: estado global `assistance` (schema en global-settings.ts).
 */

type AssistanceSettingsProps = HTMLAttributes<HTMLDivElement> & {
	assistance?: {
		enabled?: boolean
		defaultProfile?: string
		timeoutMs?: number
		maxConcurrent?: number
		autoApproveAll?: boolean
		// C18.01 (2026-10-25): scope control
		allowWrites?: boolean
		allowCommands?: boolean
		// C18.06 (2026-10-25): hard cap on tool calls
		maxActions?: number
	}
	listApiConfigMeta: Array<{ id: string; name: string; apiProvider?: string }>
	setCachedStateField: SetCachedStateField<"assistance">
}

export const AssistanceSettings = ({ assistance, listApiConfigMeta, setCachedStateField, className, ...props }: AssistanceSettingsProps) => {
	const { t } = useAppTranslation()

	// Siempre construye un objeto `assistance` completo para satisfacer el tipo
	// de setCachedStateField (mismo patrón que contextBudget en ContextManagementSettings).
	const updateAssistance = (partial: Partial<NonNullable<AssistanceSettingsProps["assistance"]>> = {}) => {
		const current = assistance ?? {}
		setCachedStateField("assistance", {
			enabled: partial.enabled ?? current.enabled ?? false,
			defaultProfile: partial.defaultProfile !== undefined ? partial.defaultProfile : current.defaultProfile,
			timeoutMs: partial.timeoutMs !== undefined ? partial.timeoutMs : current.timeoutMs,
			maxConcurrent: current.maxConcurrent,
			autoApproveAll: partial.autoApproveAll ?? current.autoApproveAll ?? false,
			// C18.01 (2026-10-25): scope flags
			allowWrites: partial.allowWrites ?? current.allowWrites ?? true,
			allowCommands: partial.allowCommands ?? current.allowCommands ?? true,
			// C18.06 (2026-10-25): max actions cap
			maxActions: partial.maxActions !== undefined ? partial.maxActions : current.maxActions,
		})
	}

	const profiles = listApiConfigMeta ?? []
	const enabled = assistance?.enabled ?? false

	return (
		<div className={className} {...props}>
			<SectionHeader section="assistance" description={t("settings:assistance.sectionHint")}>
				{t("settings:assistance.section")}
			</SectionHeader>

			<Section>
				<SearchableSetting settingId="assistance-enabled" section="assistance" label={t("settings:assistance.enabled")}>
					<VSCodeCheckbox checked={enabled} onChange={(e) => updateAssistance({ enabled: (e as any).target.checked })}>
						<span className="font-medium">{t("settings:assistance.enabled")}</span>
					</VSCodeCheckbox>
					<p className="text-vscode-descriptionForeground text-sm mt-1">
						{t("settings:assistance.enabledHint")}
					</p>
				</SearchableSetting>
			</Section>

			{enabled && (
				<Section>
					<SearchableSetting
						settingId="assistance-profile"
						section="assistance"
						label={t("settings:assistance.defaultProfile")}>
						<p className="text-vscode-descriptionForeground text-sm">
							{t("settings:assistance.defaultProfileHint")}
						</p>
						<div className="flex flex-col gap-1 mt-2 max-w-sm">
							<Select
								value={assistance?.defaultProfile || ""}
								onValueChange={(value) => updateAssistance({ defaultProfile: value })}
								data-testid="assistance-profile-select">
								<SelectTrigger className="w-full">
									<SelectValue placeholder={t("settings:assistance.selectProfilePlaceholder")} />
								</SelectTrigger>
								<SelectContent>
									{profiles.map((config) => (
										<SelectItem key={config.id} value={config.name}>
											{config.name}
											{config.apiProvider ? <span className="opacity-60 ml-1">({config.apiProvider})</span> : null}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<p className="text-vscode-descriptionForeground text-xs mt-1">
							{t("settings:assistance.profileEmptyNote")}
						</p>
					</SearchableSetting>

					<SearchableSetting
						settingId="assistance-auto-approve-all"
						section="assistance"
						label={t("settings:assistance.autoApproveAll")}>
						<VSCodeCheckbox
							checked={assistance?.autoApproveAll ?? false}
							onChange={(e) => updateAssistance({ autoApproveAll: (e as any).target.checked })}
							data-testid="assistance-auto-approve-all">
							<span className="font-medium">{t("settings:assistance.autoApproveAll")}</span>
						</VSCodeCheckbox>
						<p className="text-vscode-descriptionForeground text-sm mt-1">
							{t("settings:assistance.autoApproveAllHint")}
						</p>
						{assistance?.autoApproveAll ? (
							<p className="text-sm mt-1 text-amber-500">{t("settings:assistance.autoApproveAllWarning")}</p>
						) : null}
					</SearchableSetting>
	
					{/* C18.01 (2026-10-25): scope control — what the secondary model is allowed to do */}
					<SearchableSetting settingId="assistance-scope" section="assistance" label={t("settings:assistance.scope")}>
						<p className="text-vscode-descriptionForeground text-sm mb-1">
							{t("settings:assistance.scopeHint")}
						</p>
						<div className="flex flex-col gap-1.5 mt-1">
							<VSCodeCheckbox
								checked={assistance?.allowWrites ?? true}
								onChange={(e) => updateAssistance({ allowWrites: (e as any).target.checked })}
								data-testid="assistance-allow-writes">
								<span className="text-sm">{t("settings:assistance.allowWrites")}</span>
							</VSCodeCheckbox>
							<p className="ml-5 text-xs text-vscode-descriptionForeground">
								{t("settings:assistance.allowWritesHint")}
							</p>
							<VSCodeCheckbox
								checked={assistance?.allowCommands ?? true}
								onChange={(e) => updateAssistance({ allowCommands: (e as any).target.checked })}
								data-testid="assistance-allow-commands">
								<span className="text-sm">{t("settings:assistance.allowCommands")}</span>
							</VSCodeCheckbox>
							<p className="ml-5 text-xs text-vscode-descriptionForeground">
								{t("settings:assistance.allowCommandsHint")}
							</p>
						</div>
					</SearchableSetting>
	
					{/* C18.06 (2026-10-25): hard cap on tool calls */}
					<SearchableSetting settingId="assistance-max-actions" section="assistance" label={t("settings:assistance.maxActions")}>
						<p className="text-vscode-descriptionForeground text-sm mb-1">
							{t("settings:assistance.maxActionsHint")}
						</p>
						<div className="flex flex-col gap-1 mt-1 max-w-xs">
							<Input
								data-testid="assistance-max-actions"
								type="number"
								min={1}
								step={1}
								value={assistance?.maxActions ?? ""}
								placeholder={t("settings:assistance.maxActionsPlaceholder")}
								onChange={(e) => {
									const n = parseInt(e.target.value, 10)
									updateAssistance({ maxActions: Number.isFinite(n) && n > 0 ? n : undefined })
								}}
							/>
						</div>
						<p className="text-vscode-descriptionForeground text-xs mt-1">
							{t("settings:assistance.maxActionsUnit")}
						</p>
					</SearchableSetting>
	
					<SearchableSetting settingId="assistance-timeout" section="assistance" label={t("settings:assistance.timeout")}>
						<p className="text-vscode-descriptionForeground text-sm">
							{t("settings:assistance.timeoutHint")}
						</p>
						<div className="flex flex-col gap-1 mt-2 max-w-xs">
							<Input
								data-testid="assistance-timeout"
								type="number"
								min={5000}
								step={5000}
								value={assistance?.timeoutMs ?? 120000}
								onChange={(e) => {
									const n = parseInt(e.target.value, 10)
									updateAssistance({ timeoutMs: Number.isFinite(n) && n > 0 ? n : 120000 })
								}}
							/>
						</div>
						<p className="text-vscode-descriptionForeground text-xs mt-1">
							{t("settings:assistance.timeoutUnit")}
						</p>
					</SearchableSetting>
				</Section>
			)}
		</div>
	)
}
