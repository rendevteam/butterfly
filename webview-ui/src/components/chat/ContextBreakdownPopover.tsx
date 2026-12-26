import { memo, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { BarChart3, FoldVertical } from "lucide-react"
import { type ContextBreakdown, type ContextBreakdownItem, MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS } from "@ren-code/types"

import { Popover, PopoverContent, PopoverTrigger, Button, StandardTooltip } from "@/components/ui"
import { LucideIconButton } from "./LucideIconButton"
import { formatLargeNumber } from "@/utils/format"
import { vscode } from "@/utils/vscode"
import { AnimatedEllipsis } from "./AnimatedEllipsis"

// C15.01 (2026-10-22): RENDEV color per category (existing CSS variables)
const CATEGORY_COLORS: Record<string, string> = {
	tool_results: "var(--rencode-color-ren-talk)",
	system_prompt: "var(--rencode-color-ren)",
	assistant_messages: "var(--rencode-color-success)",
	user_messages: "var(--rencode-color-human)",
	// C15.05 (2026-10-22): residual "Otros" — tool definitions + tokenizer drift + output
	// tokens that the charCount/4 per-category estimate does not capture. Neutral on purpose.
	other: "color-mix(in_srgb, var(--vscode-foreground) 40%, transparent)",
}

// C15.01 (2026-10-22): i18n key per category (namespaced under "chat")
const CATEGORY_LABEL_KEYS: Record<string, string> = {
	tool_results: "contextBreakdown.toolResults",
	system_prompt: "contextBreakdown.systemPrompt",
	assistant_messages: "contextBreakdown.assistantMessages",
	user_messages: "contextBreakdown.userMessages",
	// C15.05 (2026-10-22): residual row (tool definitions + tokenizer drift + output tokens)
	other: "contextBreakdown.other",
}

// C15.05 (2026-10-22): a display row. `category` is widened to string because the popover
// adds a synthetic "other" residual row that is not a ContextCategory (it is never persisted —
// it is derived on the client as the difference between the real contextTokens and the
// charCount/4 per-category estimate).
type DisplayCategoryItem = Omit<ContextBreakdownItem, "category"> & { category: string }

interface ContextBreakdownPopoverProps {
	/** Whether the popover is open (controlled) */
	open: boolean
	/** Callback to open/close the popover */
	onOpenChange: (open: boolean) => void
	/** Context window size of the current model (for reference) */
	contextWindow: number
	/** Total context tokens currently used */
	contextTokens: number
	/** Callback to trigger the existing condense flow (handleCondenseContext) */
	onCondense: () => void
	/** C38.01: the user prefers truncating: the same button removes the oldest messages. */
	truncates?: boolean
	/** Whether a condense operation is currently in progress */
	isCondensing?: boolean
	/** Whether the condense button should be disabled */
	buttonsDisabled?: boolean
}

export const ContextBreakdownPopover = memo(
	({
		open,
		onOpenChange,
		contextWindow,
		contextTokens,
		onCondense,
		truncates = false,
		isCondensing = false,
		buttonsDisabled = false,
	}: ContextBreakdownPopoverProps) => {
		const { t } = useTranslation()
		const [breakdown, setBreakdown] = useState<ContextBreakdown | null>(null)
		const [loading, setLoading] = useState(false)

		// C15.01 (2026-10-22): request the breakdown from the backend when the popover opens
		useEffect(() => {
			if (open) {
				setBreakdown(null)
				setLoading(true)
				vscode.postMessage({ type: "getContextBreakdown" })
			}
		}, [open])

		// C15.01 (2026-10-22): listen for the contextBreakdownResponse message
		useEffect(() => {
			if (!open) return
			const onMessage = (event: MessageEvent) => {
				const data = event.data
				if (data?.type === "contextBreakdownResponse") {
					setBreakdown(data.contextBreakdown ?? null)
					setLoading(false)
				}
			}
			window.addEventListener("message", onMessage)
			return () => window.removeEventListener("message", onMessage)
		}, [open])

		// C15.02 (2026-10-22): auto-close when the condense operation finishes
		const prevIsCondensing = useRef(isCondensing)
		useEffect(() => {
			if (prevIsCondensing.current && !isCondensing) {
				onOpenChange(false)
			}
			prevIsCondensing.current = isCondensing
		}, [isCondensing, onOpenChange])

		// C15.05 (2026-10-22): the headline total is anchored to the SAME value the traditional
		// context bar uses (contextTokens = tokensIn+tokensOut of the last real API request). The
		// four categories are a charCount/4 estimate and never include the tool definitions or the
		// exact tokenizer count, so their sum is a lower bound. We surface that difference as an
		// "other" residual row and compute percents against the real total — this makes the popover
		// total agree with the bar instead of silently diverging from it.
		const realTotal = Math.max(breakdown?.totalTokens ?? 0, contextTokens ?? 0)
		const estimatedSum = breakdown ? breakdown.items.reduce((sum, item) => sum + item.tokens, 0) : 0
		const otherTokens = Math.max(0, realTotal - estimatedSum)

		// Rebuild rows: the four estimated categories + the "other" residual, all expressed as a
		// percent of the real total (so the bars are additive and honest).
		const displayItems: DisplayCategoryItem[] = []
		if (breakdown) {
			for (const item of breakdown.items) {
				displayItems.push({
					...item,
					percent: realTotal > 0 ? Math.round((item.tokens / realTotal) * 1000) / 10 : 0,
				})
			}
			if (otherTokens > 0) {
				displayItems.push({
					category: "other",
					tokens: otherTokens,
					percent: realTotal > 0 ? Math.round((otherTokens / realTotal) * 1000) / 10 : 0,
					messageCount: 0,
				})
			}
			displayItems.sort((a, b) => b.tokens - a.tokens)
		}

		// C15.02 (2026-10-22): disable condense with little use of the window (C38.06: 10%, like the header)
		const isOptimized = realTotal > 0 ? realTotal <= contextWindow * MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS : false
		const condenseDisabled = buttonsDisabled || isCondensing || isOptimized

		const visibleItems = displayItems.filter((item) => item.tokens > 0)
		const windowPercent = contextWindow > 0 ? Math.min(100, Math.round((realTotal / contextWindow) * 10) / 10) : 0
		const freeSpace = contextWindow > 0 ? Math.max(0, contextWindow - realTotal) : 0

		return (
			<Popover open={open} onOpenChange={onOpenChange}>
				<PopoverTrigger asChild>
					<LucideIconButton
						title={t("chat:contextBreakdown.title")}
						icon={BarChart3}
						disabled={contextWindow <= 0}
						onClick={() => onOpenChange(true)}
					/>
				</PopoverTrigger>
				<PopoverContent
					// C15.06 (2026-10-22): compacto — w-[260px] + p-3 para caber en un header estrecho
					className="w-[260px] p-3"
					align="end"
					alignOffset={0}
					side="bottom"
					sideOffset={5}
					collisionPadding={16}
					onOpenAutoFocus={(e) => e.preventDefault()}>
					{loading && (
						<div className="flex items-center justify-center py-8 text-xs text-vscode-descriptionForeground">
							<AnimatedEllipsis text={t("chat:contextBreakdown.loading")} />
						</div>
					)}

					{!loading && !breakdown && (
						<div className="flex items-center justify-center py-8 text-xs text-vscode-descriptionForeground">
							{t("chat:contextBreakdown.empty")}
						</div>
					)}

					{!loading && breakdown && (
							<div className="space-y-3">
								{/* Header: title + estimate note */}
								<div className="flex items-center gap-1">
									<h4 className="m-0 flex-1 text-sm font-medium leading-none">
										{t("chat:contextBreakdown.title")}
									</h4>
									<StandardTooltip content={t("chat:contextBreakdown.estimateNote")}>
										<span className="cursor-help text-xs text-vscode-descriptionForeground">*</span>
									</StandardTooltip>
								</div>

							{/* Total / window — anchored to the same value the context bar shows (C15.05) */}
							<div className="flex items-baseline justify-between text-xs text-vscode-descriptionForeground">
								<span>
									<span className="text-vscode-foreground">{formatLargeNumber(realTotal)}</span>{" "}
									/ {formatLargeNumber(contextWindow)} tokens
								</span>
								<span>{windowPercent}%</span>
							</div>

							{/* Category bars */}
							{visibleItems.length > 0 ? (
								<div className="space-y-2">
									{visibleItems.map((item) => (
										<CategoryBar key={item.category} item={item} />
									))}
								</div>
							) : (
								<div className="text-xs text-vscode-descriptionForeground">{t("chat:contextBreakdown.empty")}</div>
							)}

							{/* Free space */}
							{freeSpace > 0 && (
								<div className="text-xs text-vscode-descriptionForeground">
									{t("chat:contextBreakdown.freeSpace")}:{" "}
									<span className="text-vscode-foreground">{formatLargeNumber(freeSpace)}</span> tokens
								</div>
							)}

							{/* Separator + action */}
							<div className="border-t border-vscode-dropdown-border pt-2.5">
								<Button
									variant="outline"
									size="sm"
									className="h-6 w-full text-[11px]"
									disabled={condenseDisabled}
									onClick={onCondense}>
									<FoldVertical className="size-3.5 mr-1.5" />
									<AnimatedEllipsis
										text={
											truncates
												? t("chat:contextManagement.truncation.action")
												: isCondensing
													? t("chat:contextBreakdown.condensing")
													: t("chat:contextBreakdown.condenseHint")
										}
									/>
								</Button>
								{isOptimized && !isCondensing && (
									<p className="m-0 mt-2 text-center text-[11px] text-vscode-descriptionForeground">
										{t("chat:contextManagement.unavailable.lowUse", {
											percent: MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS * 100,
										})}
									</p>
								)}
							</div>
						</div>
					)}
				</PopoverContent>
			</Popover>
		)
	},
)

ContextBreakdownPopover.displayName = "ContextBreakdownPopover"

// C15.01 (2026-10-22): a single category row (color dot + label + value + proportional bar)
// C15.05 (2026-10-22): accepts DisplayCategoryItem (category widened to string) so it can also
// render the synthetic "other" residual row.
const CategoryBar = memo(({ item }: { item: DisplayCategoryItem }) => {
	const { t } = useTranslation()
	const labelKey = CATEGORY_LABEL_KEYS[item.category] ?? item.category
	const color = CATEGORY_COLORS[item.category] ?? "var(--vscode-foreground)"

	return (
		<div className="space-y-0.5">
			<div className="flex items-center gap-1 text-[11px]">
				<span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
				<span className="flex-1 truncate">{t(`chat:${labelKey}`)}</span>
				<span className="shrink-0 tabular-nums text-vscode-descriptionForeground">
					{formatLargeNumber(item.tokens)} · {item.percent}%
				</span>
			</div>
			<div className="h-1 w-full overflow-hidden rounded-full bg-vscode-inputBackground">
				<div className="h-full rounded-full" style={{ width: `${item.percent}%`, backgroundColor: color }} />
			</div>
		</div>
	)
})

CategoryBar.displayName = "CategoryBar"
