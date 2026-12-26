import { useCallback, useState } from "react"
import { Trans } from "react-i18next"
import { ArrowLeft, Brain } from "lucide-react"
import { VSCodeCheckbox } from "@vscode/webview-ui-toolkit/react"

import { openAiModelInfoSaneDefaults, type ProviderSettings } from "@ren-code/types"

import { useExtensionState } from "@src/context/ExtensionStateContext"
import { validateApiConfiguration } from "@src/utils/validate"
import { vscode } from "@src/utils/vscode"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Button } from "@src/components/ui"

import ApiOptions from "../settings/ApiOptions"
import { Tab, TabContent } from "../common/Tab"

import RooHero from "./RooHero"
import AgentNamingStep from "./AgentNamingStep"

// C37.07 (2026-12-25): suggested provider. OpenAI Compatible covers local servers and most services;
// the address is the default one of llama.cpp.
// The context window is only suggested here (C37.09): openAiModelInfoSaneDefaults is shared with other
// providers and with saved profiles, where a larger one would overflow their models.
const SUGGESTED_OPENAI_SETTINGS = {
	openAiBaseUrl: "http://127.0.0.1:8080/v1",
	openAiCustomModelInfo: { ...openAiModelInfoSaneDefaults, contextWindow: 262_144 },
} satisfies ProviderSettings
const DEFAULT_WELCOME_API_CONFIGURATION: ProviderSettings = {
	apiProvider: "openai",
	...SUGGESTED_OPENAI_SETTINGS,
}

const getWelcomeApiConfiguration = (
	apiConfiguration?: ProviderSettings,
	zooCodeIsAuthenticated?: boolean,
): ProviderSettings => {
	// validateApiConfiguration treats a missing apiProvider as valid (no switch case matches),
	// so we explicitly fall back here before delegating to it for incomplete-but-set configs.
	if (!apiConfiguration?.apiProvider) {
		return DEFAULT_WELCOME_API_CONFIGURATION
	}

	const validationError = validateApiConfiguration(apiConfiguration, undefined, undefined, zooCodeIsAuthenticated)
	if (validationError) {
		// Going back and forth in the wizard must not erase what was already typed.
		return apiConfiguration.apiProvider === DEFAULT_WELCOME_API_CONFIGURATION.apiProvider
			? { ...DEFAULT_WELCOME_API_CONFIGURATION, ...apiConfiguration }
			: DEFAULT_WELCOME_API_CONFIGURATION
	}

	return apiConfiguration
}

// C9.01 (2026-08-18): the onboarding wizard is now three steps:
//   landing → naming (new) → provider
type WelcomeStep = "landing" | "naming" | "provider"

const WelcomeViewProvider = () => {
	const {
		apiConfiguration,
		currentApiConfigName,
		setApiConfiguration,
		uriScheme,
		zooCodeIsAuthenticated,
		agentName,
		agentIcon,
		agentColor,
		// C27.01 (2026-11-11): Modo Lite — preset
		liteModePreset,
		applyLiteModePreset,
	} = useExtensionState()
	const { t } = useAppTranslation()
	const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
	const [step, setStep] = useState<WelcomeStep>("landing")
	const [welcomeApiConfiguration, setWelcomeApiConfiguration] = useState<ProviderSettings>()
	const effectiveApiConfiguration =
		welcomeApiConfiguration ?? getWelcomeApiConfiguration(apiConfiguration, zooCodeIsAuthenticated)

	const setApiConfigurationFieldForApiOptions = useCallback(
		<K extends keyof ProviderSettings>(field: K, value: ProviderSettings[K]) => {
			// Also suggest the values when OpenAI Compatible is chosen from the list, if never set.
			const { openAiBaseUrl, openAiCustomModelInfo } = effectiveApiConfiguration
			const suggested: ProviderSettings =
				field === "apiProvider" && value === "openai"
					? {
							openAiBaseUrl: openAiBaseUrl ?? SUGGESTED_OPENAI_SETTINGS.openAiBaseUrl,
							openAiCustomModelInfo:
								openAiCustomModelInfo ?? SUGGESTED_OPENAI_SETTINGS.openAiCustomModelInfo,
						}
					: {}
			setWelcomeApiConfiguration((current) => ({
				...(current ?? effectiveApiConfiguration),
				...suggested,
				[field]: value,
			}))
			setApiConfiguration({ ...suggested, [field]: value })
		},
		[effectiveApiConfiguration, setApiConfiguration],
	)

	// Step 1 → 2: leave the landing and go to the agent-naming step.
	const handleLandingContinue = useCallback(() => {
		setStep("naming")
	}, [])

	// Step 2 → 3: persist the chosen identity (if any) and go to the provider step.
	const handleIdentityContinue = useCallback(
		(identity: { agentName?: string; agentIcon?: string; agentColor?: string }) => {
			const updatedSettings: Record<string, unknown> = {}
			if (identity.agentName !== undefined) {
				updatedSettings.agentName = identity.agentName
			}
			if (identity.agentIcon !== undefined) {
				updatedSettings.agentIcon = identity.agentIcon
			}
			if (identity.agentColor !== undefined) {
				updatedSettings.agentColor = identity.agentColor
			}
			if (Object.keys(updatedSettings).length > 0) {
				vscode.postMessage({ type: "updateSettings", updatedSettings })
			}

			const initialApiConfiguration = getWelcomeApiConfiguration(apiConfiguration, zooCodeIsAuthenticated)
			setWelcomeApiConfiguration(initialApiConfiguration)
			setApiConfiguration(initialApiConfiguration)

			setStep("provider")
		},
		[apiConfiguration, setApiConfiguration, zooCodeIsAuthenticated],
	)

	// Step 3: finalize — validate the provider and persist it.
	const handleProviderFinish = useCallback(() => {
		const error = validateApiConfiguration(effectiveApiConfiguration, undefined, undefined, zooCodeIsAuthenticated)

		if (error) {
			setErrorMessage(error)
			return
		}

		setErrorMessage(undefined)
		vscode.postMessage({
			type: "upsertApiConfiguration",
			text: currentApiConfigName,
			apiConfiguration: effectiveApiConfiguration,
		})
	}, [effectiveApiConfiguration, currentApiConfigName, zooCodeIsAuthenticated])

	if (step === "landing") {
		return (
			<Tab>
				<TabContent className="relative flex flex-col gap-4 p-6 justify-center">
					<RooHero showLogo />
					<h2 className="mt-0 mb-0 text-xl">{t("welcome:landing.greeting")}</h2>

					<div className="space-y-4 leading-normal">
						<p className="text-base text-vscode-foreground">
							<Trans i18nKey="welcome:landing.introduction" />
						</p>
					</div>

					<div className="mt-2 flex gap-2 items-center">
						<Button onClick={handleLandingContinue} variant="primary" data-testid="button-primary">
							{t("welcome:agentNaming.heading")}
						</Button>
					</div>

					{/* C27.01 (2026-11-11): Modo Lite — toggle de onboarding (primera vez) */}
					<div className="mt-4">
						<VSCodeCheckbox
							checked={liteModePreset ?? false}
							onChange={(e: any) => {
								const checked = e.target.checked === true
								applyLiteModePreset(checked)
							}}>
							{t("welcome:liteModePreset.label")}
						</VSCodeCheckbox>
						<p className="text-vscode-descriptionForeground text-sm mt-0">
							{t("welcome:liteModePreset.description")}
						</p>
					</div>

					<div className="absolute bottom-6 left-6">
						<button
							onClick={() => vscode.postMessage({ type: "importSettings" })}
							className="cursor-pointer bg-transparent border-none p-0 text-vscode-foreground hover:underline">
							{t("welcome:importSettings")}
						</button>
					</div>
				</TabContent>
			</Tab>
		)
	}

	if (step === "naming") {
		return (
			<Tab>
				<TabContent className="flex flex-col gap-4 p-6">
					<AgentNamingStep
							initialName={agentName}
							initialIcon={agentIcon}
							initialColor={agentColor}
							onBack={() => setStep("landing")}
							onContinue={handleIdentityContinue}
						/>
				</TabContent>
			</Tab>
		)
	}

	// step === "provider"
	return (
		<Tab>
			<TabContent className="flex flex-col gap-4 p-6">
				<Brain className="size-8" strokeWidth={1.5} />
				<h2 className="mt-0 mb-0 text-xl">{t("welcome:providerSignup.heading")}</h2>

				<p className="text-base text-vscode-foreground">
					<Trans i18nKey="welcome:providerSignup.chooseProvider" />
				</p>

				<div className="mb-8">
					<ApiOptions
						fromWelcomeView
						apiConfiguration={effectiveApiConfiguration}
						uriScheme={uriScheme}
						setApiConfigurationField={setApiConfigurationFieldForApiOptions}
						errorMessage={errorMessage}
						setErrorMessage={setErrorMessage}
					/>
				</div>

				<div className="-mt-4 flex gap-2">
					<Button onClick={() => setStep("naming")} variant="secondary">
						<ArrowLeft className="size-4" />
						{t("welcome:providerSignup.goBack")}
					</Button>
					<Button onClick={handleProviderFinish} variant="primary">
						{t("welcome:providerSignup.finish")} →
					</Button>
				</div>
			</TabContent>
		</Tab>
	)
}

export default WelcomeViewProvider
