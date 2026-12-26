import { fireEvent, render } from "@/utils/test-utils"

import { OpenAICompatible } from "../OpenAICompatible"

vi.mock("@src/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("@src/components/ui", () => ({
	Button: ({ children }: any) => <button>{children}</button>,
	StandardTooltip: ({ children }: any) => <>{children}</>,
}))
vi.mock("vscrui", () => ({ Checkbox: ({ children }: any) => <label>{children}</label> }))
vi.mock("../../ModelPicker", () => ({ ModelPicker: () => null }))
vi.mock("../../R1FormatSetting", () => ({ R1FormatSetting: () => null }))
vi.mock("../../ThinkingBudget", () => ({ ThinkingBudget: () => null }))
vi.mock("@vscode/webview-ui-toolkit/react", () => ({
	VSCodeButton: ({ children }: any) => <button>{children}</button>,
	VSCodeTextField: ({ children }: any) => <div>{children}</div>,
}))

const setup = (openAiBaseUrl?: string, extra = {}) => {
	const setField = vi.fn()
	const view = render(
		<OpenAICompatible
			apiConfiguration={{ apiProvider: "openai", openAiBaseUrl, ...extra }}
			setApiConfigurationField={setField}
			organizationAllowList={{ allowAll: true, providers: {} }}
		/>,
	)
	return { ...view, setField }
}

describe("context window sizes", () => {
	it("offers from 16K to 1M and changes only the window", () => {
		const { getByTestId, getAllByTestId, setField } = setup()
		expect(getAllByTestId(/^context-window-/).map((chip) => chip.textContent)).toEqual(
			["16K", "32K", "64K", "128K", "192K", "256K", "512K", "1M"],
		)
		fireEvent.click(getByTestId("context-window-65536"))
		expect(setField).toHaveBeenCalledWith(
			"openAiCustomModelInfo",
			expect.objectContaining({ contextWindow: 65536, maxTokens: -1, supportsImages: true }),
		)
	})
})

describe("button to empty the base URL", () => {
	it("empties the field", () => {
		const { getByTestId, setField } = setup("http://127.0.0.1:8080/v1")
		fireEvent.click(getByTestId("clear-base-url"))
		expect(setField).toHaveBeenCalledWith("openAiBaseUrl", "")
	})

	it("is not shown when there is nothing to empty", () => {
		expect(setup("").queryByTestId("clear-base-url")).toBeNull()
	})
})

describe("Azure options", () => {
	it("are only shown in a profile that already uses them", () => {
		expect(setup("https://x").queryByText("settings:modelInfo.useAzure")).toBeNull()
		expect(setup("https://x", { openAiUseAzure: true }).getByText("settings:modelInfo.useAzure")).toBeInTheDocument()
	})
})
