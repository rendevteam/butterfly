import { useEffect, useId, useState } from "react"

import { cn } from "@/lib/utils"

// Iteration 13 (2026-07-10): Replaced roo-logo.svg with rencode-logo.png (RENCODE gecko), subtle fade-in + hover scale
// Iteration 19 (2026-07-11): Replaced rencode-logo.png (539KB) with rencode-logo.svg (5.8KB) — 93x size reduction for performance
// C31.01 (2026-12-13): Logo de Butterfly en la vista de inicio (solo con `showLogo`).
// C39.07 (2026-12-26): también en el inicio del chat, centrado, más chico y tenue (`centered`).
// SVG en línea con la geometría canónica de assets/icons/icon.svg; los colores salen de variables CSS
// (`--rencode-logo-*` en index.css) para adaptarse al tema claro u oscuro de VS Code.

/** Quiet time between one flutter and the next, and before the first one. */
const FLUTTER_EVERY_MS = 5_000
const FIRST_FLUTTER_MS = 1_200

/**
 * C39.09 (2026-12-26): the wings flutter from time to time. The animation is only in the page while
 * it runs: an endless CSS animation would keep drawing frames with the wings still.
 */
const useFlutter = (enabled: boolean) => {
	const [isFluttering, setIsFluttering] = useState(false)
	const [delay, setDelay] = useState(FIRST_FLUTTER_MS)

	useEffect(() => {
		if (!enabled || isFluttering) {
			return
		}
		const timer = setTimeout(() => setIsFluttering(true), delay)
		return () => clearTimeout(timer)
	}, [enabled, isFluttering, delay])

	const onAnimationEnd = () => {
		setDelay(FLUTTER_EVERY_MS)
		setIsFluttering(false)
	}

	return { className: isFluttering ? "rencode-logo-flutter" : undefined, onAnimationEnd }
}

interface ButterflyLogoProps {
	size?: number
	/** The wings flutter from time to time. */
	animated?: boolean
}

export const ButterflyLogo = ({ size = 64, animated = false }: ButterflyLogoProps) => {
	const flutter = useFlutter(animated)
	// IDs únicos por instancia: dos logos en la misma página no comparten degradados.
	const uid = useId().replace(/:/g, "")
	const upper = `rencode-logo-upper-${uid}`
	const lower = `rencode-logo-lower-${uid}`
	const wingUp = `rencode-logo-wing-up-${uid}`
	const wingLow = `rencode-logo-wing-low-${uid}`
	const antenna = `rencode-logo-antenna-${uid}`
	return (
		<svg
			className="rencode-hero-logo"
			width={size}
			height={size}
			viewBox="-9 -9 18 18"
			role="img"
			aria-label="Butterfly"
			data-testid="butterfly-logo">
			<defs>
				<linearGradient id={upper} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" className="rencode-logo-upper-a" />
					<stop offset="1" className="rencode-logo-upper-b" />
				</linearGradient>
				<linearGradient id={lower} x1="0" y1="0" x2="0.85" y2="1">
					<stop offset="0" className="rencode-logo-lower-a" />
					<stop offset="1" className="rencode-logo-lower-b" />
				</linearGradient>
			</defs>
			<g transform="scale(1,-1)">
				{/* Las cuatro alas juntas: se pliegan hacia el cuerpo, que está en x = 0 */}
				<g data-testid="butterfly-wings" {...flutter}>
					<path
						id={wingUp}
						fill={`url(#${upper})`}
						d="M 0.82 0.55 C 1.35 2.65, 3.80 5.65, 7.55 6.15 C 8.05 6.20, 8.35 5.85, 8.18 5.15 L 7.30 1.15 C 7.20 0.65, 6.82 0.35, 6.25 0.24 L 3.72 -0.18 L 0.82 0.55 Z"
					/>
					<use href={`#${wingUp}`} transform="scale(-1,1)" />
					<path
						id={wingLow}
						fill={`url(#${lower})`}
						d="M 3.72 -0.18 L 7.05 -1.42 C 7.55 -1.62, 7.72 -2.02, 7.40 -2.58 L 5.62 -5.58 C 5.35 -6.03, 4.88 -6.12, 4.42 -5.82 L 1.02 -3.58 C 0.70 -3.37, 0.56 -3.03, 0.58 -2.62 L 0.82 0.55 L 3.72 -0.18 Z"
					/>
					<use href={`#${wingLow}`} transform="scale(-1,1)" />
				</g>
				<path
					className="rencode-logo-body"
					d="M -0.72 -3.82 L -0.86 3.62 Q -0.87 4.05 -0.46 4.12 L 0.46 4.12 Q 0.87 4.05 0.86 3.62 L 0.72 -3.82 Q 0.71 -4.22 0.31 -4.28 L -0.31 -4.28 Q -0.71 -4.22 -0.72 -3.82 Z"
				/>
				<rect className="rencode-logo-body" x="-0.85" y="4.18" width="1.70" height="1.58" rx="0.24" />
				<path
					id={antenna}
					className="rencode-logo-antenna"
					fill="none"
					strokeWidth="0.30"
					strokeLinecap="square"
					strokeLinejoin="miter"
					d="M 0.36 5.46 L 0.58 6.14 L 1.72 6.82"
				/>
				<use href={`#${antenna}`} transform="scale(-1,1)" />
			</g>
		</svg>
	)
}

interface RooHeroProps {
	showLogo?: boolean
	centered?: boolean
}

const RooHero = ({ showLogo = false, centered = false }: RooHeroProps) => {
	const [imagesBaseUri] = useState(() => {
		const w = window as any
		return w.IMAGES_BASE_URI || ""
	})
	void imagesBaseUri

	return (
		// La opacidad va aquí: la animación de entrada del logo termina siempre en opacity: 1
		<div className={cn("flex", centered ? "justify-center opacity-80" : "mb-4 justify-start pt-4")}>
			{showLogo && <ButterflyLogo size={centered ? 56 : undefined} animated={centered} />}
		</div>
	)
}

export default RooHero
