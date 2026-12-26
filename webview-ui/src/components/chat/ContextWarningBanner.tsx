import { memo } from "react"
import { useTranslation } from "react-i18next"
import { AlertTriangle, X } from "lucide-react"

import { Button } from "@/components/ui"
import { AnimatedEllipsis } from "./AnimatedEllipsis"

/**
 * C15.03 (2026-10-22): Proactive context warning banner.
 *
 * Appears between the chat and the ChatTextArea when context usage exceeds
 * 80% of the context window. Dismissible per crossing; reappears only when
 * context drops below 80% and crosses back above it.
 */
interface ContextWarningBannerProps {
	/** Current context token count */
	contextTokens: number
	/** Total context window size of the model */
	contextWindow: number
	/** Callback to trigger the existing condense flow */
	onCondense: () => void
	/** C38.01: the button truncates instead of condensing */
	truncates?: boolean
	/** Whether condense is currently in progress */
	isCondensing?: boolean
	/** Dismiss the banner */
	onDismiss: () => void
}

const CONTEXT_WARNING_THRESHOLD = 0.8 // 80% — hardcodeado en v1 (ver §25.7 decisión #9)

export const ContextWarningBanner = memo(
	({ contextTokens, contextWindow, onCondense, truncates = false, isCondensing = false, onDismiss }: ContextWarningBannerProps) => {
		const { t } = useTranslation()

		// Show only when context exceeds the threshold and contextWindow is valid
		if (contextWindow <= 0 || contextTokens / contextWindow <= CONTEXT_WARNING_THRESHOLD) {
			return null
		}

		const percent = Math.round((contextTokens / contextWindow) * 100)

		return (
			<div
				data-testid="context-warning-banner"
				className="mx-3 mb-1 flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5"
				style={{ minHeight: 32 }}>
				<AlertTriangle className="size-4 shrink-0 text-amber-500" />
				<span className="flex-1 text-xs">{t("chat:contextWarning.message", { percent })}</span>
				<Button
					variant="outline"
					size="sm"
					className="h-6 shrink-0 px-2 text-xs"
					disabled={isCondensing}
					onClick={onCondense}>
					<AnimatedEllipsis
						text={
							truncates
								? t("chat:contextManagement.truncation.actionShort")
								: isCondensing
									? t("chat:contextBreakdown.condensing")
									: t("chat:contextWarning.condenseNow")
						}
					/>
				</Button>
				<button
					className="shrink-0 text-xs text-vscode-descriptionForeground transition-colors hover:text-vscode-foreground"
					onClick={onDismiss}
					aria-label={t("chat:contextWarning.dismiss")}>
					<X className="size-3.5" />
				</button>
			</div>
		)
	}
)

ContextWarningBanner.displayName = "ContextWarningBanner"
