import fs from "fs"
import path from "path"

import { CHAT_THREAD_STYLES } from "@ren-code/types"

import { fireEvent, render, screen } from "@/utils/test-utils"
import { useThreadStylePreview } from "@/utils/accentColor"
import es from "@/i18n/locales/es/settings.json"
import en from "@/i18n/locales/en/settings.json"

import { PersonalizationSettings } from "../PersonalizationSettings"

vi.mock("../SearchableSetting", () => ({
	SearchableSetting: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

const option = (style: string) => screen.getByTestId(`personalization-thread-${style}`)

describe("thread line style", () => {
	it("offers every style, each drawn with its own shape, and starts with the simple line", () => {
		render(<PersonalizationSettings setCachedStateField={vi.fn()} />)

		for (const style of CHAT_THREAD_STYLES) {
			expect(option(style).querySelector(`[data-thread="${style}"] .rencode-border-l`)).not.toBeNull()
			expect(option(style)).toHaveAttribute("aria-pressed", String(style === "plain"))
		}
	})

	it("saves the chosen style, and nothing for the default one", () => {
		const setCachedStateField = vi.fn()
		render(<PersonalizationSettings chatThreadStyle="branch" setCachedStateField={setCachedStateField} />)
		expect(option("branch")).toHaveAttribute("aria-pressed", "true")

		fireEvent.click(option("dots"))
		expect(setCachedStateField).toHaveBeenLastCalledWith("chatThreadStyle", "dots")
		fireEvent.click(option("plain"))
		expect(setCachedStateField).toHaveBeenLastCalledWith("chatThreadStyle", undefined)
	})

	it("has a name for every style in both languages", () => {
		for (const style of CHAT_THREAD_STYLES) {
			const key = `thread${style.charAt(0).toUpperCase()}${style.slice(1)}` as keyof typeof es.personalization
			expect(es.personalization[key]).toBeTruthy()
			expect(en.personalization[key]).toBeTruthy()
		}
	})

	it("previews the choice and restores the saved one when Settings closes", () => {
		const View = ({ style }: { style?: string }) => {
			useThreadStylePreview(style, "branch")
			return null
		}
		const applied = () => document.documentElement.getAttribute("data-thread")

		const { rerender, unmount } = render(<View style="branch" />)
		rerender(<View style="halo" />)
		expect(applied()).toBe("halo")
		rerender(<View style={undefined} />)
		expect(applied()).toBeNull()
		unmount()
		expect(applied()).toBe("branch")
		document.documentElement.removeAttribute("data-thread")
	})

	// The build repeats the color in a later @supports rule. With the `border` shorthand, that rule
	// also resets the width to 3px on every side, and all the shapes get a thick frame.
	it("does not use the border shorthand to draw the line", () => {
		const css = fs.readFileSync(path.resolve(__dirname, "../../../index.css"), "utf-8")
		const rule = css.match(/\.rencode-border-l::before \{([^}]*)\}/)![1].replace(/\/\*[\s\S]*?\*\//g, "")
		expect(rule).toContain("border-width: var(--rencode-thread-border)")
		expect(rule).not.toMatch(/\bborder:/)
	})
})
