import React from "react"

// Iteration 8 (2026-07-09): Automatic detection and animation of "..." ellipsis patterns
// This component detects "..." and applies a subtle pulsing animation.
// Animation is controlled via the `animate` prop (default: true).
// Set animate={false} for completed blocks where "..." should remain static.
// Usage: <AnimatedEllipsis text="Pensando..." animate={isStreaming && isLast} />

interface AnimatedEllipsisProps {
	text: string
	animate?: boolean
	className?: string
	style?: React.CSSProperties
}

const ELLIPSIS_REGEX = /\.\.\./g

export const AnimatedEllipsis = ({ text, animate = true, className, style }: AnimatedEllipsisProps) => {
	// If no ellipsis pattern exists, render plain text (zero overhead)
	if (!text.includes("...")) {
		return (
			<span className={className} style={style}>
				{text}
			</span>
		)
	}

	// If animation disabled, render text as-is
	if (!animate) {
		return (
			<span className={className} style={style}>
				{text}
			</span>
		)
	}

	// Split text by ellipsis to wrap each dot in animated spans
	const parts = text.split(ELLIPSIS_REGEX)

	return (
		<span className={className} style={style}>
			{parts.map((part, index) => (
				<React.Fragment key={index}>
					{part}
					{index < parts.length - 1 && (
						<span className="ren-ellipsis-animated">
							<span className="ren-ellipsis-dot">.</span>
							<span className="ren-ellipsis-dot">.</span>
							<span className="ren-ellipsis-dot">.</span>
						</span>
					)}
				</React.Fragment>
			))}
		</span>
	)
}

// Iteration 8: Helper to render any i18n text with automatic ellipsis animation
// Use this instead of plain <span> for all chat headers
export const renderAnimatedText = (text: string, style?: React.CSSProperties) => (
	<AnimatedEllipsis text={text} style={style} />
)
