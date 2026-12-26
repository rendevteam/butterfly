import { act, fireEvent, render, screen } from "@/utils/test-utils"

import RooHero, { ButterflyLogo } from "../RooHero"

const wings = () => screen.getByTestId("butterfly-wings")
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe("flutter of the logo", () => {
	beforeEach(() => vi.useFakeTimers())
	afterEach(() => vi.useRealTimers())

	it("flutters in the start of the chat, rests, and flutters again", () => {
		render(<RooHero showLogo centered />)
		expect(wings()).not.toHaveClass("rencode-logo-flutter")

		wait(1_200)
		expect(wings()).toHaveClass("rencode-logo-flutter")

		fireEvent.animationEnd(wings())
		wait(4_900)
		expect(wings()).not.toHaveClass("rencode-logo-flutter")
		wait(100)
		expect(wings()).toHaveClass("rencode-logo-flutter")
	})

	it("is not restarted by the entrance of the logo", () => {
		render(<RooHero showLogo centered />)
		wait(1_200)
		fireEvent.animationEnd(screen.getByTestId("butterfly-logo"))
		expect(wings()).toHaveClass("rencode-logo-flutter")
	})

	it("stays still in the setup assistant and in About", () => {
		const { unmount } = render(<RooHero showLogo />)
		wait(60_000)
		expect(wings()).not.toHaveClass("rencode-logo-flutter")
		unmount()

		render(<ButterflyLogo size={56} />)
		wait(60_000)
		expect(wings()).not.toHaveClass("rencode-logo-flutter")
	})
})
