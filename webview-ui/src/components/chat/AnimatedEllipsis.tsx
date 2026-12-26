import React from "react"

// Iteration 8 (2026-07-09): Automatic detection and animation of "..." ellipsis patterns
// This component detects "..." and applies a subtle pulsing animation.
// Animation is controlled via the `animate` prop (default: true).
// C39.04 (2026-12-26): every text that says something is in progress goes through here, also in
// buttons and settings. Only the ending dots move ("..." or "…"): the ones in the middle may
// belong to what the user wrote. Placeholders and menu items do not use it.
// C39.06 (2026-12-26): with animate={false} the action is over, so the ending dots are not shown.
// Dots on screen always move; still dots would say something is in progress when it is not.
// Usage: <AnimatedEllipsis text="Pensando..." animate={isStreaming && isLast} />

interface AnimatedEllipsisProps {
	text: string
	animate?: boolean
	className?: string
	style?: React.CSSProperties
}

const ENDING_ELLIPSIS = /(?:\.{3}|…)\s*$/

export const AnimatedEllipsis = ({ text, animate = true, className, style }: AnimatedEllipsisProps) => {
	const ending = text.match(ENDING_ELLIPSIS)

	if (!ending || !animate) {
		return (
			<span className={className} style={style}>
				{ending ? text.slice(0, ending.index) : text}
			</span>
		)
	}

	return (
		<span className={className} style={style}>
			{text.slice(0, ending.index)}
			<span className="ren-ellipsis-animated">
				<span className="ren-ellipsis-dot">.</span>
				<span className="ren-ellipsis-dot">.</span>
				<span className="ren-ellipsis-dot">.</span>
			</span>
		</span>
	)
}

// Iteration 8: Helper to render any i18n text with automatic ellipsis animation
// Use this instead of plain <span> for all chat headers
export const renderAnimatedText = (text: string, style?: React.CSSProperties) => (
	<AnimatedEllipsis text={text} style={style} />
)
