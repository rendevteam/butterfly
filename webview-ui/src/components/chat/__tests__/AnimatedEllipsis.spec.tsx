import { render } from "@/utils/test-utils"

import { AnimatedEllipsis } from "../AnimatedEllipsis"
import { InProgressRow } from "../context-management"

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => `${key}. En proceso...` }),
	initReactI18next: { type: "3rdParty", init: () => {} },
	Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}))

const dots = (container: HTMLElement) => container.querySelectorAll(".ren-ellipsis-dot").length

describe("AnimatedEllipsis", () => {
	it.each(["Pensando...", "Calculando…", "Pensando... "])("animates the ending dots of %j", (text) => {
		const { container } = render(<AnimatedEllipsis text={text} />)
		expect(dots(container)).toBe(3)
		expect(container.textContent).toMatch(/[a-z]\.\.\.$/)
	})

	it("only animates the ending dots, not the ones inside the text", () => {
		const { container } = render(<AnimatedEllipsis text="Buscando «a...b» en la web..." />)
		expect(dots(container)).toBe(3)
		expect(container.textContent).toBe("Buscando «a...b» en la web...")
	})

	it("does not leave still dots when the action is over", () => {
		const { container } = render(<AnimatedEllipsis text="Pensando..." animate={false} />)
		expect(container.textContent).toBe("Pensando")
	})

	it("leaves the rest of the texts as they are", () => {
		for (const text of ["Buscó «a...b»", "Listo."]) {
			const { container } = render(<AnimatedEllipsis text={text} />)
			expect(dots(container)).toBe(0)
			expect(container.textContent).toBe(text)
		}
	})
})

describe("InProgressRow", () => {
	it.each(["condense_context", "sliding_window_truncation"] as const)("animates the dots of %s", (eventType) => {
		expect(dots(render(<InProgressRow eventType={eventType} />).container)).toBe(3)
	})
})
