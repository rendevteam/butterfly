// npx vitest src/components/welcome/__tests__/WelcomeViewProvider.spec.tsx

import React from "react"
import { render, screen, fireEvent } from "@/utils/test-utils"
import { openRouterDefaultModelId } from "@ren-code/types"

import * as ExtensionStateContext from "@src/context/ExtensionStateContext"
const { ExtensionStateContextProvider } = ExtensionStateContext

import WelcomeViewProvider from "../WelcomeViewProvider"
import { vscode } from "@src/utils/vscode"

// Mock VSCode components
vi.mock("@vscode/webview-ui-toolkit/react", () => ({
	VSCodeLink: ({ children, onClick }: any) => (
		<button onClick={onClick} data-testid="vscode-link">
			{children}
		</button>
	),
}))

vi.mock("@src/components/ui", () => ({
	Button: ({ children, onClick, variant }: any) => (
		<button onClick={onClick} data-testid={`button-${variant}`}>
			{children}
		</button>
	),
	Input: ({ value, onChange, ...rest }: any) => (
		<input
			value={value}
			onChange={onChange}
			data-testid={rest["data-testid"]}
			placeholder={rest.placeholder}
		/>
	),
}))

vi.mock("../../settings/ApiOptions", () => ({
	default: ({ apiConfiguration }: any) => (
		<div
			data-testid="api-options"
			data-provider={apiConfiguration.apiProvider}
			data-model={apiConfiguration.openRouterModelId}>
			API Options Component
		</div>
	),
}))

vi.mock("../../common/Tab", () => ({
	Tab: ({ children }: any) => <div data-testid="tab">{children}</div>,
	TabContent: ({ children, className }: any) => (
		<div data-testid="tab-content" className={className}>
			{children}
		</div>
	),
}))

vi.mock("../RooHero", () => ({
	default: () => <div data-testid="roo-hero">Roo Hero</div>,
}))

vi.mock("lucide-react", () => ({
	ArrowLeft: () => <span data-testid="arrow-left-icon">left</span>,
	Brain: () => <span data-testid="brain-icon">brain</span>,
	Sparkles: () => <span data-testid="sparkles-icon">sparkles</span>,
}))

vi.mock("@src/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

vi.mock("react-i18next", () => ({
	Trans: ({ i18nKey, children }: any) => <span data-testid={`trans-${i18nKey}`}>{children || i18nKey}</span>,
	initReactI18next: {
		type: "3rdParty",
		init: () => {},
	},
}))

vi.mock("i18next", () => ({
	default: {
		t: (key: string) => key,
	},
}))

vi.mock("@src/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({
		t: (key: string) => key,
	}),
}))

// Mock buildDocLink
vi.mock("@/utils/docLinks", () => ({
	buildDocLink: (path: string, source: string) => `https://docs.zoocode.dev/${path}?utm_source=${source}`,
}))

const renderWelcomeViewProvider = (extensionState = {}) => {
	const useExtensionStateMock = vi.spyOn(ExtensionStateContext, "useExtensionState")
	const setApiConfiguration = vi.fn()
	useExtensionStateMock.mockReturnValue({
		apiConfiguration: {},
		currentApiConfigName: "default",
		setApiConfiguration,
		uriScheme: "vscode",
		...extensionState,
	} as any)

	render(
		<ExtensionStateContextProvider>
			<WelcomeViewProvider />
		</ExtensionStateContextProvider>,
	)

	return { useExtensionStateMock, setApiConfiguration }
}

describe("WelcomeViewProvider", () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("renders the landing screen by default", () => {
		renderWelcomeViewProvider()

		expect(screen.getByText(/welcome:landing.greeting/)).toBeInTheDocument()
		expect(screen.getByTestId("trans-welcome:landing.introduction")).toBeInTheDocument()
		expect(screen.getByTestId("button-primary")).toBeInTheDocument()
		expect(screen.getByText(/welcome:importSettings/)).toBeInTheDocument()
	})

	it("opens the agent-naming step when Get Started is clicked on the landing", () => {
		renderWelcomeViewProvider()

		fireEvent.click(screen.getByTestId("button-primary"))

		// C9.01: the wizard now goes landing → naming → provider
		expect(screen.getByText(/welcome:agentNaming.heading/)).toBeInTheDocument()
		expect(screen.queryByTestId("api-options")).not.toBeInTheDocument()
	})

	it("persists the chosen agent name/emoji and continues to the provider step", () => {
		renderWelcomeViewProvider()

		fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
		fireEvent.change(screen.getByTestId("agent-naming-name"), { target: { value: "Ada" } })
		fireEvent.click(screen.getByTestId("agent-naming-emoji-🚀"))
		fireEvent.click(screen.getByTestId("button-primary")) // naming → provider (continue)

		expect(vscode.postMessage).toHaveBeenCalledWith({
			type: "updateSettings",
			updatedSettings: { agentName: "Ada", agentEmoji: "🚀" },
		})
		expect(screen.getByTestId("api-options")).toBeInTheDocument()
		expect(screen.getByTestId("trans-welcome:providerSignup.chooseProvider")).toBeInTheDocument()
	})

	it("skipping the naming step posts no identity and continues to the provider step", () => {
		renderWelcomeViewProvider()

		fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
		fireEvent.click(screen.getByTestId("agent-naming-skip"))

		expect(vscode.postMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: "updateSettings" }))
		expect(screen.getByTestId("api-options")).toBeInTheDocument()
	})

	it("moves to the naming step when 'Get Started' is clicked on landing", () => {
		renderWelcomeViewProvider()

		const getStartedButton = screen.getByTestId("button-primary")
		fireEvent.click(getStartedButton)

		expect(screen.getByText(/welcome:agentNaming.heading/)).toBeInTheDocument()
		expect(screen.queryByTestId("api-options")).not.toBeInTheDocument()
	})

	it("treats the built-in Anthropic default as empty onboarding config", () => {
		const { setApiConfiguration } = renderWelcomeViewProvider({
			apiConfiguration: {
				apiProvider: "anthropic",
				apiModelId: "claude-sonnet-4-5",
			},
		})

		fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
		fireEvent.click(screen.getByTestId("button-primary")) // naming → provider

		expect(screen.getByTestId("api-options")).toHaveAttribute("data-provider", "openrouter")
		expect(screen.getByTestId("api-options")).toHaveAttribute("data-model", openRouterDefaultModelId)
		expect(setApiConfiguration).toHaveBeenCalledWith({
			apiProvider: "openrouter",
			openRouterModelId: openRouterDefaultModelId,
		})
	})

	it("keeps the landing screen centered", () => {
		renderWelcomeViewProvider()

		expect(screen.getByTestId("tab-content")).toHaveClass("justify-center")
	})

	it("does not enter auth-in-progress state after reaching the provider step", () => {
		renderWelcomeViewProvider()

		const getStartedButton = screen.getByTestId("button-primary")
		fireEvent.click(getStartedButton) // landing → naming
		fireEvent.click(screen.getByTestId("button-primary")) // naming → provider

		expect(screen.queryByTestId("progress-ring")).not.toBeInTheDocument()
		expect(screen.getByTestId("api-options")).toBeInTheDocument()
	})

	describe("Provider Selection Screen", () => {
		// C9.01: the wizard is now 3 steps (landing → naming → provider)
		const navigateToProviderSelection = () => {
			fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
			fireEvent.click(screen.getByTestId("button-primary")) // naming → provider
		}

		it("shows provider configuration without Router selection controls", () => {
			renderWelcomeViewProvider()
			navigateToProviderSelection()

			expect(screen.getByTestId("api-options")).toBeInTheDocument()
			expect(screen.queryByTestId("radio-group")).not.toBeInTheDocument()
		})

		it("shows provider setup copy", () => {
			renderWelcomeViewProvider()
			navigateToProviderSelection()

			expect(screen.getByTestId("trans-welcome:providerSignup.chooseProvider")).toBeInTheDocument()
		})

		it("top-aligns provider setup content so tall forms remain reachable", () => {
			renderWelcomeViewProvider()
			navigateToProviderSelection()

			expect(screen.getByTestId("tab-content")).not.toHaveClass("justify-center")
		})

		it("shows API options immediately", () => {
			renderWelcomeViewProvider()
			navigateToProviderSelection()

			const apiOptions = screen.queryByTestId("api-options")
			expect(apiOptions).toBeInTheDocument()
		})

		it("returns to the naming step when Back is clicked on the provider step", () => {
			renderWelcomeViewProvider()
			navigateToProviderSelection()

			fireEvent.click(screen.getByTestId("button-secondary"))

			expect(screen.getByText(/welcome:agentNaming.heading/)).toBeInTheDocument()
			expect(screen.queryByTestId("api-options")).not.toBeInTheDocument()
		})
	})

	it("saves the configured provider from setup", () => {
		const apiConfiguration = {
			apiProvider: "openrouter" as const,
			openRouterApiKey: "test-key",
			openRouterModelId: openRouterDefaultModelId,
		}
		renderWelcomeViewProvider({ apiConfiguration })

		fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
		fireEvent.click(screen.getByTestId("button-primary")) // naming → provider
		fireEvent.click(screen.getByText(/welcome:providerSignup.finish/)) // finish

		expect(vscode.postMessage).toHaveBeenCalledWith({
			type: "upsertApiConfiguration",
			text: "default",
			apiConfiguration,
		})
	})

	it("returns to the naming step, then landing, when Back is clicked", () => {
		renderWelcomeViewProvider()

		fireEvent.click(screen.getByTestId("button-primary")) // landing → naming
		fireEvent.click(screen.getByTestId("button-secondary")) // naming → landing (back)

		expect(screen.getByText(/welcome:landing.greeting/)).toBeInTheDocument()
		expect(screen.queryByTestId("api-options")).not.toBeInTheDocument()
	})

	it("imports settings from the landing screen", () => {
		renderWelcomeViewProvider()

		fireEvent.click(screen.getByText(/welcome:importSettings/))

		expect(vscode.postMessage).toHaveBeenCalledWith({ type: "importSettings" })
	})
})
