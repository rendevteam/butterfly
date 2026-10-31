import { HTMLAttributes, useState, useEffect, useRef } from "react"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Button, Input } from "@src/components/ui"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"
import { vscode } from "@src/utils/vscode"

import { SetCachedStateField } from "./types"
import { Section } from "./Section"
import { SectionHeader } from "./SectionHeader"
import { SearchableSetting } from "./SearchableSetting"

/**
 * C22.02 (2026-10-29) / C22.03 (2026-10-29): Servicio prefill-monitor — URL + API key configurables.
 *
 * Botón "Probar conexión" enruta el fetch a través del extension host (Node.js)
 * para evitar restricciones CSP del webview. Muestra el resultado en vivo.
 *
 * Persistencia: `prefillServiceUrl` + `prefillServiceApiKey` en el estado global.
 */

type PrefillSettingsProps = HTMLAttributes<HTMLDivElement> & {
	prefillServiceUrl?: string | null
	prefillServiceApiKey?: string | null
	prefillPollMs?: number | null
	setCachedStateField: SetCachedStateField<"prefillServiceUrl" | "prefillServiceApiKey" | "prefillPollMs">
}

type TestResult =
	| { status: "idle" }
	| { status: "testing" }
	| { status: "success"; data: string }
	| { status: "error"; message: string }

export const PrefillSettings = ({
	prefillServiceUrl,
	prefillServiceApiKey,
	prefillPollMs,
	setCachedStateField,
	className,
	...props
}: PrefillSettingsProps) => {
	const { t } = useAppTranslation()
	const [testResult, setTestResult] = useState<TestResult>({ status: "idle" })
	const listeningRef = useRef(false)

	// Escuchar respuesta del extension host
	useEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			const message = event.data
			if (message && message.type === "prefillTestResponse" && message.prefillTestResult) {
				const result = message.prefillTestResult
				if (result.success) {
					setTestResult({ status: "success", data: JSON.stringify(result.data, null, 2) })
				} else {
					setTestResult({ status: "error", message: result.message })
				}
			}
		}
		window.addEventListener("message", handleMessage)
		listeningRef.current = true
		return () => {
			window.removeEventListener("message", handleMessage)
			listeningRef.current = false
		}
	}, [])

	const handleUrlChange = (value: string) => {
		setCachedStateField("prefillServiceUrl", value.trim() || undefined)
	}

	const handleApiKeyChange = (value: string) => {
		setCachedStateField("prefillServiceApiKey", value.trim() || undefined)
	}

	const handleTest = () => {
		const url = prefillServiceUrl?.trim() || "http://192.168.100.190:19010"
		const apiKey = prefillServiceApiKey?.trim() || undefined

		setTestResult({ status: "testing" })

		// Enviar al extension host (Node.js, sin restricciones CSP)
		vscode.postMessage({
			type: "testPrefillConnection",
			values: { url, apiKey },
		} as any)

		// Timeout de seguridad: si no responde en 6s, mostrar error
		setTimeout(() => {
			if (listeningRef.current) {
				setTestResult((prev) => {
					if (prev.status === "testing") {
						return { status: "error", message: t("settings:prefill.testTimeout") }
					}
					return prev
				})
			}
		}, 6000)
	}

	return (
		<div className={className} {...props}>
			<SectionHeader section="prefill" description={t("settings:prefill.sectionHint")}>
				{t("settings:prefill.section")}
			</SectionHeader>

			<Section>
				<SearchableSetting
					settingId="prefill-service-url"
					section="prefill"
					label={t("settings:prefill.urlLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:prefill.urlHint")}</p>
					<div className="flex flex-col gap-1 mt-2 max-w-sm">
						<Input
							data-testid="prefill-service-url"
							value={prefillServiceUrl ?? ""}
							placeholder={t("settings:prefill.urlPlaceholder")}
							onChange={(e) => handleUrlChange(e.target.value)}
						/>
					</div>
					<p className="text-vscode-descriptionForeground text-xs mt-1">
						{t("settings:prefill.urlEmptyNote")}
					</p>
				</SearchableSetting>

				<SearchableSetting
					settingId="prefill-service-api-key"
					section="prefill"
					label={t("settings:prefill.apiKeyLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:prefill.apiKeyHint")}</p>
					<div className="flex flex-col gap-1 mt-2 max-w-sm">
						<Input
							data-testid="prefill-service-api-key"
							type="password"
							value={prefillServiceApiKey ?? ""}
							placeholder={t("settings:prefill.apiKeyPlaceholder")}
							onChange={(e) => handleApiKeyChange(e.target.value)}
						/>
					</div>
					<p className="text-vscode-descriptionForeground text-xs mt-1">
						{t("settings:prefill.apiKeyEmptyNote")}
					</p>
				</SearchableSetting>
	
				<SearchableSetting
					settingId="prefill-poll-ms"
					section="prefill"
					label={t("settings:prefill.pollMsLabel")}>
					<p className="text-vscode-descriptionForeground text-sm">{t("settings:prefill.pollMsHint")}</p>
					<div className="flex flex-col gap-1 mt-2 max-w-[120px]">
						<Input
							data-testid="prefill-poll-ms"
							type="number"
							min={100}
							max={5000}
							step={100}
							value={prefillPollMs ?? 500}
							onChange={(e) => {
								const v = parseInt(e.target.value, 10)
								setCachedStateField("prefillPollMs", Number.isFinite(v) && v >= 100 ? v : undefined)
							}}
						/>
					</div>
					<p className="text-vscode-descriptionForeground text-xs mt-1">
						{t("settings:prefill.pollMsEmptyNote")}
					</p>
				</SearchableSetting>
	
				{/* Botón "Probar conexión" */}
				<div className="flex items-center gap-3 mt-4">
					<Button
						data-testid="prefill-test-connection"
						onClick={handleTest}
						disabled={testResult.status === "testing"}
						variant="outline"
						size="sm"
						className="gap-2">
						{testResult.status === "testing" ? (
							<Loader2 size={14} className="animate-spin" />
						) : (
							<>
								{t("settings:prefill.testButton")}
							</>
						)}
					</Button>

					{/* Resultado */}
					{testResult.status === "success" && (
						<div className="flex items-start gap-2 flex-1 min-w-0">
							<CheckCircle2 size={16} className="text-green-500 shrink-0 mt-0.5" />
							<pre className="text-xs font-mono bg-vscode-editor-background p-2 rounded overflow-x-auto max-h-32 overflow-y-auto whitespace-pre-wrap break-all">
								{testResult.data}
							</pre>
						</div>
					)}
					{testResult.status === "error" && (
						<div className="flex items-start gap-2 flex-1 min-w-0">
							<XCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
							<span className="text-xs text-red-400">{testResult.message}</span>
						</div>
					)}
				</div>
			</Section>
		</div>
	)
}
