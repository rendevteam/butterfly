// C17.04/C17.05/C18.03/C18.04 (2026-10-25): AssistanceProgressCard — live, real-time, EXPANDABLE view of
// a background (ghost) assistance task. Replaces the old opaque "flat" behavior.
//
// - Collapsed: status + latest action + actions counter + elapsed timer + token usage.
// - Expanded (accordion): the full running timeline of every action the secondary model has
//   performed (a "sub-chat" of the ghost), plus its task + profile + files touched.
//   On a terminal status it shows the result/summary.
// - While working, offers two controls: "Stop & Capture" (halt and keep what it has, as-is)
//   and "Abort" (kill aggressively, no partial).
// - In terminal states, a dismiss (X) button lets the user clear the card from the list.
//
// Driven by the `assistanceProgress` ExtensionMessage (one upserted entry per job).
import { memo, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { CheckCircle2, XCircle, TimerOff, Loader2, ListChecks, ChevronDown, Square, Hand, X } from "lucide-react"
import { AnimatedEllipsis } from "./AnimatedEllipsis"

export type AssistanceProgressStatus = "working" | "completed" | "captured" | "error" | "timeout"

export interface AssistanceProgressData {
	jobId: string
	status: AssistanceProgressStatus
	/** The most recent action the ghost performed (while working). */
	action?: string
	/** Number of tool/command actions performed so far. */
	actionsCount?: number
	/** Full running timeline of performed actions (the "sub-chat"). */
	actions?: string[]
	/** The delegated task prompt (shown in the accordion detail). */
	task?: string
	/** The secondary profile name used. */
	profile?: string
	/** Terminal summary/result (on completed/captured/error/timeout). */
	summary?: string
	/** C18.03: running token totals (available in both working and terminal states). */
	tokensIn?: number
	tokensOut?: number
	/** C18.04: unique file paths touched by write/edit tools (terminal states only). */
	filesTouched?: string[]
	/** Timestamp of the update. */
	ts?: number
}

interface AssistanceProgressCardProps {
	progress: AssistanceProgressData
	onControl: (jobId: string, mode: "stop" | "abort") => void
	/** Dismiss/remove the card from the list (visible in terminal states only). */
	onDismiss?: (jobId: string) => void
}

/** Format a millisecond elapsed value into a compact "Xs"/"Xm Ys" string. */
function formatElapsed(ms: number): string {
	const s = Math.max(0, Math.floor(ms / 1000))
	if (s < 60) return `${s}s`
	const m = Math.floor(s / 60)
	const rs = s % 60
	return `${m}m ${rs}s`
}

export const AssistanceProgressCard = memo(({ progress, onControl, onDismiss }: AssistanceProgressCardProps) => {
	const { t } = useTranslation()
	const { jobId, status, action, actionsCount, actions, task, profile, summary, tokensIn, tokensOut, filesTouched } = progress
	const [elapsedMs, setElapsedMs] = useState<number>(0)
	const [expanded, setExpanded] = useState<boolean>(false)
	const startedAtRef = useRef<number>(Date.now())
	const listRef = useRef<HTMLDivElement>(null)

	const isTerminal = status !== "working"

	// Auto-expand while working so the user sees the live "sub-chat"; keep it open when the
	// action count grows, but allow the user to collapse at any time.
	useEffect(() => {
		if (status === "working" && !expanded) {
			// Only auto-expand if the user hasn't explicitly collapsed it (first action).
			setExpanded(true)
		}
	}, [status]) // eslint-disable-line react-hooks/exhaustive-deps

	// Elapsed timer while working.
	useEffect(() => {
		if (status !== "working") return
		const id = setInterval(() => setElapsedMs(Date.now() - startedAtRef.current), 1000)
		return () => clearInterval(id)
	}, [status, jobId]) // eslint-disable-line react-hooks/exhaustive-deps

	// Keep the action list scrolled to the bottom as new actions arrive.
	useEffect(() => {
		if (expanded && listRef.current) {
			listRef.current.scrollTop = listRef.current.scrollHeight
		}
	}, [actions, expanded])

	// Icon + accent color per status.
	let icon: React.ReactNode
	let accentVar: string
	if (status === "working") {
		icon = <Loader2 className="size-4 shrink-0 animate-spin" />
		accentVar = "var(--rencode-chatrow-accent)"
	} else if (status === "completed" || status === "captured") {
		icon = <CheckCircle2 className="size-4 shrink-0" />
		accentVar = "var(--rencode-chatrow-accent)"
	} else if (status === "timeout") {
		icon = <TimerOff className="size-4 shrink-0" />
		accentVar = "var(--rencode-amber, #d9a441)"
	} else {
		icon = <XCircle className="size-4 shrink-0" />
		accentVar = "var(--rencode-red, #e5695e)"
	}

	const titleKey =
		status === "working"
			? "chat:assistanceProgress.working"
			: status === "completed"
				? "chat:assistanceProgress.completed"
				: status === "captured"
					? "chat:assistanceProgress.captured"
					: status === "timeout"
						? "chat:assistanceProgress.timeout"
						: "chat:assistanceProgress.error"

	const actionList = actions ?? []
	// C18.04: filesTouched also makes the accordion worth expanding.
	const hasFiles = (filesTouched?.length ?? 0) > 0
	const showDetail = (task || profile || actionList.length > 0 || summary || hasFiles) ?? false
	// C18.03: compact token display (e.g. "4.2K").
	const tokenTotal = (tokensIn ?? 0) + (tokensOut ?? 0)
	const tokenLabel = tokenTotal >= 1000 ? `${(tokenTotal / 1000).toFixed(1)}K` : `${tokenTotal}`

	// C18.09 (2026-10-25): restyle to match the chat's "Background Opacity First" (C8.03)
	// philosophy — subtle surface background + thin left accent stripe instead of a
	// prominent full-perimeter border.
	return (
		<div
			data-testid={`assistance-progress-card-${jobId}`}
			className="mx-3 mb-1 overflow-hidden rounded-md"
			style={{
				background: "var(--rencode-surface-chip-bg)",
				borderLeft: `2px solid ${accentVar}`,
			}}>
			{/* Header row */}
			<div className="flex items-start gap-2 px-3 py-2">
				<span className="mt-0.5" style={{ color: accentVar }}>
					{icon}
				</span>
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-2">
						<span className="text-xs font-medium" style={{ color: accentVar }}>
							{t(titleKey)}
						</span>
						{typeof actionsCount === "number" && actionsCount > 0 && (
							<span className="flex items-center gap-1 text-xs text-vscode-descriptionForeground">
								<ListChecks className="size-3" />
								{t("chat:assistanceProgress.actionsCount", { count: actionsCount })}
							</span>
						)}
						{/* C18.03 (2026-10-25): live token usage */}
						{tokenTotal > 0 && (
							<span className="text-xs text-vscode-descriptionForeground tabular-nums">
								{t("chat:assistanceProgress.tokens", { label: tokenLabel })}
							</span>
						)}
						{status === "working" && (
							<span className="text-xs text-vscode-descriptionForeground tabular-nums">{formatElapsed(elapsedMs)}</span>
						)}
						{status === "working" && action && (
							<span className="truncate text-xs text-vscode-descriptionForeground" title={action}>
								› {action}
							</span>
						)}
						{status === "working" && !action && (
							<AnimatedEllipsis
								text={t("chat:assistanceProgress.started")}
								className="text-xs text-vscode-descriptionForeground"
							/>
						)}
					</div>
					{isTerminal && summary && (
						<div className="mt-0.5 break-words text-xs text-vscode-descriptionForeground">{summary}</div>
					)}
				</div>

				{/* Controls + expand toggle */}
				<div className="flex shrink-0 items-center gap-1">
					{status === "working" && (
						<>
							<button
								className="flex h-6 items-center gap-1 rounded px-2 text-xs text-vscode-descriptionForeground hover:bg-[var(--rencode-surface-chip-bg)]"
								onClick={() => onControl(jobId, "stop")}
								title={t("chat:assistanceProgress.stop.tooltip")}
								aria-label={t("chat:assistanceProgress.stop.title")}>
								<Square className="size-3.5" />
								{t("chat:assistanceProgress.stop.title")}
							</button>
							<button
								className="flex h-6 items-center gap-1 rounded px-2 text-xs text-vscode-descriptionForeground hover:bg-[var(--rencode-surface-chip-bg)]"
								onClick={() => onControl(jobId, "abort")}
								title={t("chat:assistanceProgress.abort.tooltip")}
								aria-label={t("chat:assistanceProgress.abort.title")}>
								<Hand className="size-3.5" />
								{t("chat:assistanceProgress.abort.title")}
							</button>
						</>
					)}
					{showDetail && (
						<button
							className="flex h-6 w-6 items-center justify-center rounded text-vscode-descriptionForeground hover:bg-[var(--rencode-surface-chip-bg)]"
							onClick={() => setExpanded((v) => !v)}
							aria-label={expanded ? "collapse" : "expand"}>
							<ChevronDown className={`size-4 transition-transform ${expanded ? "" : "-rotate-90"}`} />
						</button>
					)}
					{/* C17.06 (2026-10-25): Dismiss button — visible only in terminal states */}
					{isTerminal && onDismiss && (
						<button
							className="flex h-6 w-6 items-center justify-center rounded text-vscode-descriptionForeground hover:bg-[var(--rencode-surface-chip-bg)] hover:text-vscode-foreground"
							onClick={() => onDismiss(jobId)}
							title={t("chat:assistanceProgress.dismiss.tooltip")}
							aria-label={t("chat:assistanceProgress.dismiss.tooltip")}>
							<X className="size-3.5" />
						</button>
					)}
				</div>
			</div>

			{/* Accordion detail: task + profile + full action timeline */}
			{expanded && showDetail && (
				/* C18.05/C18.09 (2026-10-25): scroller + subtle separator consistent with chat style */
				<div className="max-h-64 overflow-y-auto border-t px-3 py-2" style={{ borderColor: "var(--rencode-surface-border)" }}>
					{task && (
						<div className="mb-1.5">
							<div className="text-[11px] uppercase tracking-wide text-vscode-descriptionForeground">{t("chat:assistanceProgress.task")}</div>
							<div className="break-words text-xs text-vscode-foreground">{task}</div>
						</div>
					)}
					{profile && (
						<div className="mb-1.5 flex items-center gap-1 text-xs text-vscode-descriptionForeground">
							<span className="text-[11px] uppercase tracking-wide">{t("chat:assistanceProgress.profile")}:</span>
							<span className="text-vscode-foreground">{profile}</span>
						</div>
					)}
					{/* C18.04 (2026-10-25): files touched by write/edit tools */}
					{hasFiles && (
						<div className="mb-1.5">
							<div className="text-[11px] uppercase tracking-wide text-vscode-descriptionForeground">{t("chat:assistanceProgress.filesTouched")}</div>
							<div className="flex flex-wrap gap-1">
								{filesTouched!.map((f) => (
									<span key={f} className="rounded bg-[var(--rencode-surface-chip-bg)] px-1.5 py-0.5 text-[11px] text-vscode-foreground" title={f}>
										{f}
									</span>
								))}
							</div>
						</div>
					)}
					{actionList.length > 0 && (
						<div>
							<div className="mb-1 flex items-center gap-1 text-[11px] uppercase tracking-wide text-vscode-descriptionForeground">
								<ListChecks className="size-3" />
								{t("chat:assistanceProgress.actions")}
							</div>
							<div
								ref={listRef}
								className="max-h-48 overflow-y-auto rounded bg-[var(--rencode-surface-chip-bg)] py-1 pr-2">
								{actionList.map((a, i) => (
									<div key={i} className="flex items-center gap-1.5 px-2 py-0.5 text-xs">
										<span className="shrink-0 tabular-nums text-vscode-descriptionForeground">{i + 1}.</span>
										<span className="break-words text-vscode-foreground">{a}</span>
									</div>
								))}
							</div>
						</div>
					)}
					{isTerminal && summary && (
						<div className="mt-1.5 break-words whitespace-pre-wrap text-xs text-vscode-foreground">{summary}</div>
					)}
				</div>
			)}
		</div>
	)
})

AssistanceProgressCard.displayName = "AssistanceProgressCard"
