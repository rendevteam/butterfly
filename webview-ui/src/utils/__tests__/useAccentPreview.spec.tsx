import { render } from "@/utils/test-utils"

import { useAccentPreview } from "../accentColor"

const View = ({ color, saved }: { color?: string; saved?: string }) => {
	useAccentPreview(color, saved)
	return null
}
const accent = () => document.documentElement.getAttribute("data-border-color")

describe("useAccentPreview", () => {
	it("shows the chosen color, and the saved one when it is discarded or the view closes", () => {
		const { rerender, unmount } = render(<View color="amber" saved="amber" />)
		rerender(<View color="mint" saved="amber" />)
		expect(accent()).toBe("mint")
		rerender(<View color="amber" saved="amber" />) // discard
		expect(accent()).toBe("amber")
		rerender(<View color={undefined} saved="amber" />) // default color
		expect(accent()).toBeNull()
		unmount()
		expect(accent()).toBe("amber")
	})

	it("keeps the new color after saving", () => {
		const { rerender, unmount } = render(<View color="amber" saved="amber" />)
		rerender(<View color="mint" saved="amber" />)
		rerender(<View color="mint" saved="mint" />)
		unmount()
		expect(accent()).toBe("mint")
	})
})
