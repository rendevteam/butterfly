import { smartKeepPercent } from "../global-settings.js"

const uses = Array.from({ length: 101 }, (_, i) => i / 100)

describe("smartKeepPercent", () => {
	it("trims little with room left and more as the context fills up", () => {
		expect([0.25, 0.5, 0.75, 0.99].map((use) => Math.round(smartKeepPercent(use)))).toEqual([83, 60, 41, 33])
		uses.slice(1).forEach((use, i) => expect(smartKeepPercent(use)).toBeLessThan(smartKeepPercent(uses[i])))
	})

	it("never leaves a fuller context with less memory than an emptier one", () => {
		const left = uses.map((use) => use * smartKeepPercent(use))
		left.slice(1).forEach((value, i) => expect(value).toBeGreaterThanOrEqual(left[i] - 0.01))
	})

	it("is bounded outside the range", () => {
		expect(smartKeepPercent(-1)).toBe(smartKeepPercent(0))
		expect(smartKeepPercent(7)).toBe(smartKeepPercent(1))
	})
})
