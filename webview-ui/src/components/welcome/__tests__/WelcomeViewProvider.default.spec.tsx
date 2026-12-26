import type { ProviderSettings } from "@ren-code/types"

import { cleanup, fireEvent, render, screen } from "@/utils/test-utils"

import WelcomeViewProvider from "../WelcomeViewProvider"

let apiConfiguration: ProviderSettings | undefined
vi.mock("@src/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("@src/context/ExtensionStateContext", () => ({
	useExtensionState: () => ({ apiConfiguration, setApiConfiguration: vi.fn(), applyLiteModePreset: vi.fn() }),
}))
vi.mock("react-i18next", () => ({ Trans: () => null, initReactI18next: { type: "3rdParty", init: () => {} } }))
// The validator returns its texts: without them, an incomplete configuration would look valid.
vi.mock("i18next", () => ({ default: { t: (key: string) => key } }))
vi.mock("../RooHero", () => ({ default: () => null }))
vi.mock("../AgentNamingStep", () => ({
	default: ({ onContinue }: any) => <button data-testid="next" onClick={() => onContinue({})} />,
}))
vi.mock("../../settings/ApiOptions", () => ({
	default: ({ apiConfiguration, setApiConfigurationField }: any) => (
		<>
			<p data-testid="api">{JSON.stringify(apiConfiguration)}</p>
			<button data-testid="openai" onClick={() => setApiConfigurationField("apiProvider", "openai")} />
			<button data-testid="clear" onClick={() => setApiConfigurationField("openAiBaseUrl", "")} />
		</>
	),
}))

function openProviderStep(configuration?: ProviderSettings) {
	cleanup()
	apiConfiguration = configuration
	const { getByTestId } = render(<WelcomeViewProvider />)
	fireEvent.click(getByTestId("button-primary"))
	fireEvent.click(getByTestId("next"))
	return shown()
}
const shown = () => JSON.parse(screen.getByTestId("api").textContent!)
const URL = "http://127.0.0.1:8080/v1"

describe("suggested provider in the welcome wizard", () => {
	it("is OpenAI Compatible, with a local address", () => {
		const suggested = openProviderStep()
		expect(suggested).toMatchObject({ apiProvider: "openai", openAiBaseUrl: URL })
		expect(suggested.openAiCustomModelInfo.contextWindow).toBe(262144)
		expect(openProviderStep({ apiProvider: "openrouter" }).apiProvider).toBe("openai")
	})

	it("keeps what was already typed", () => {
		const typed: ProviderSettings = { apiProvider: "openai", openAiBaseUrl: "http://localhost:9000/v1" }
		expect(openProviderStep(typed)).toMatchObject(typed)
		const openAiCustomModelInfo = { contextWindow: 32768, supportsPromptCache: false }
		expect(openProviderStep({ ...typed, openAiCustomModelInfo })).toEqual({ ...typed, openAiCustomModelInfo })
	})

	it("also suggests the address when it is chosen from the list, and lets it be emptied", () => {
		openProviderStep({ apiProvider: "ollama", ollamaModelId: "qwen" })
		fireEvent.click(screen.getByTestId("openai"))
		expect(shown()).toMatchObject({
			apiProvider: "openai",
			openAiBaseUrl: URL,
			openAiCustomModelInfo: { contextWindow: 262144 },
		})
		fireEvent.click(screen.getByTestId("clear"))
		expect(shown().openAiBaseUrl).toBe("")
	})

	it("respects a complete configuration of another provider", () => {
		const saved: ProviderSettings = { apiProvider: "ollama", ollamaModelId: "qwen" }
		expect(openProviderStep(saved)).toEqual(saved)
	})
})
