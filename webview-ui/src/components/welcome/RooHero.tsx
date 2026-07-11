import { useState } from "react"

// Iteration 13 (2026-07-10): Replaced roo-logo.svg with rencode-logo.png (RENCODE gecko), subtle fade-in + hover scale
// Iteration 19 (2026-07-11): Replaced rencode-logo.png (539KB) with rencode-logo.svg (5.8KB) — 93x size reduction for performance
const RooHero = () => {
	const [imagesBaseUri] = useState(() => {
		const w = window as any
		return w.IMAGES_BASE_URI || ""
	})

	return (
		<div className="mb-4 flex justify-center pt-4">
		</div>
	)
}

export default RooHero
