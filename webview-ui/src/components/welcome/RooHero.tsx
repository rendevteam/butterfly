import { useState } from "react"

// Iteration 13 (2026-07-10): Replaced roo-logo.svg with rencode-logo.png (RENCODE gecko), subtle fade-in + hover scale
const RooHero = () => {
	const [imagesBaseUri] = useState(() => {
		const w = window as any
		return w.IMAGES_BASE_URI || ""
	})

	return (
		<div className="mb-4 flex justify-center pt-4">
			<img
				src={imagesBaseUri + "/rencode-logo.png"}
				alt="RENCODE logo"
				className="h-10 opacity-0 animate-[roo-hero-fade_0.6s_ease-out_forwards] transition-transform_duration-300 hover:scale-110"
			/>
		</div>
	)
}

export default RooHero
