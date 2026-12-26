import { fireEvent, render } from "@/utils/test-utils"

import { AgentNamingStep } from "../AgentNamingStep"

vi.mock("@src/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }))

const accent = () => document.documentElement.getAttribute("data-border-color")

function setup(initialColor?: string) {
	if (initialColor) document.documentElement.setAttribute("data-border-color", initialColor)
	const onContinue = vi.fn()
	const view = render(<AgentNamingStep initialColor={initialColor} onBack={vi.fn()} onContinue={onContinue} />)
	return { ...view, onContinue, pick: (c: string) => fireEvent.click(view.getByTestId(`agent-naming-color-${c}`)) }
}

describe("accent color in the welcome wizard", () => {
	afterEach(() => document.documentElement.removeAttribute("data-border-color"))

	it("changes the interface at once, and keeps it on continue", () => {
		const { pick, getByTestId, onContinue, unmount } = setup()
		expect(accent()).toBeNull()
		pick("plum")
		expect(accent()).toBe("plum")
		pick("coral")
		expect(accent()).toBe("coral")
		fireEvent.click(getByTestId("agent-naming-continue"))
		expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ agentColor: "coral" }))
		unmount()
		expect(accent()).toBe("coral")
	})

	it("brings back the saved color when leaving without confirming", () => {
		const { pick, unmount } = setup("mint")
		pick("plum")
		unmount()
		expect(accent()).toBe("mint")
	})

	it("can go back to the default color", () => {
		const { pick, getByTestId, onContinue } = setup("mint")
		pick("navy")
		expect(accent()).toBeNull()
		fireEvent.click(getByTestId("agent-naming-continue"))
		expect(onContinue).toHaveBeenCalledWith(expect.objectContaining({ agentColor: "navy" }))
	})

	it("sends no color when it did not change", () => {
		const { getByTestId, onContinue } = setup()
		fireEvent.click(getByTestId("agent-naming-continue"))
		expect(onContinue.mock.calls[0][0].agentColor).toBeUndefined()
	})
})
