import { memo, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Check, Dna, X } from "lucide-react"
import { safeJsonParse } from "@roo/core"
import { vscode } from "@/utils/vscode"
import type { ClineMessage } from "@ren-code/types"
import type { AgentEvolveEntry } from "./PromptEvolutionCard"

export type { AgentEvolveEntry }

/**
 * C25.01 (2026-11-07): Sticky bar that surfaces any pending Agent Evolution
 * proposals above the chat input, so they cannot scroll away while the user
 * is busy reading other rows. Each row keeps its approve/reject actions;
 * resolving one shows a short non-invasive feedback line that auto-dismisses.
 *
 * Lives in `ChatView` (pinned above `ChatTextArea`) so it is always visible
 * while the user is at the input. The chat-card version in `ChatRow` stays
 * for in-line context but both share the same persistence messages.
 */
interface PromptEvolutionPendingBarProps {
	/** `agent_evolve` rows still pending user action (resolved ones filtered out). */
	pending: ClineMessage[]
	onApprove: (ts: number, entry: AgentEvolveEntry) => void
	onReject: (ts: number, entry: AgentEvolveEntry) => void
}

type FeedbackState =
	| { kind: "none" }
	| { kind: "approved"; label: string }
	| { kind: "rejected"; label: string }

const FEEDBACK_TTL_MS = 2500

const PromptEvolutionPendingBar = ({ pending, onApprove, onReject }: PromptEvolutionPendingBarProps) => {
	const { t } = useTranslation()
	const [feedback, setFeedback] = useState<FeedbackState>({ kind: "none" })

	useEffect(() => {
		if (feedback.kind === "none") return
		const id = setTimeout(() => setFeedback({ kind: "none" }), FEEDBACK_TTL_MS)
		return () => clearTimeout(id)
	}, [feedback])

	if (pending.length === 0 && feedback.kind === "none") return null

	const handleApprove = (ts: number, entry: AgentEvolveEntry) => {
		onApprove(ts, entry)
		setFeedback({ kind: "approved", label: entry.title })
	}

	const handleReject = (ts: number, entry: AgentEvolveEntry) => {
		onReject(ts, entry)
		setFeedback({ kind: "rejected", label: entry.title })
	}

	return (
		<div
			className="relative w-[calc(100%-16px)] ml-auto mr-auto mb-1 flex flex-col gap-1"
			style={{
				borderRadius: "6px",
				border: "1px solid var(--vscode-widget-border)",
				background: "color-mix(in srgb, var(--vscode-editor-background) 80%, var(--vscode-badge-background) 20%)",
				padding: "6px 8px",
			}}>
			{pending.map((msg) => {
				let entry: AgentEvolveEntry | undefined
				try {
					entry = safeJsonParse<AgentEvolveEntry>(msg.text ?? "")
				} catch {}
				if (!entry) return null
				return (
					<div
						key={msg.ts}
						className="flex items-center justify-between gap-2"
						style={{ padding: "2px 0" }}>
						<div className="flex items-center gap-2 min-w-0 grow">
							<Dna style={{ width: 14, height: 14, flexShrink: 0, opacity: 0.7 }} />
							<span style={{ fontSize: "11px", opacity: 0.7, flexShrink: 0 }}>
								{entry.section}:
							</span>
							<span
								className="truncate"
								style={{ fontSize: "12px" }}
								title={entry.title}>
								{entry.title}
							</span>
						</div>
						<div className="flex items-center gap-1 flex-shrink-0">
							<button
								onClick={() => handleApprove(msg.ts, entry)}
								className="flex items-center gap-1 rounded px-2 py-0.5 text-xs"
								style={{
									background: "var(--vscode-button-background, transparent)",
									border: "1px solid var(--vscode-button-border, transparent)",
									color: "var(--vscode-button-foreground)",
									cursor: "pointer",
								}}>
								<Check style={{ width: 12, height: 12 }} />
								{t("chat:promptEvolution.approve")}
							</button>
							<button
								onClick={() => handleReject(msg.ts, entry)}
								className="flex items-center gap-1 rounded px-2 py-0.5 text-xs"
								style={{
									background: "var(--vscode-button-secondaryBackground, transparent)",
									border: "1px solid var(--vscode-button-secondaryBorder, transparent)",
									color: "var(--vscode-button-secondaryForeground)",
									opacity: 0.8,
									cursor: "pointer",
								}}>
								<X style={{ width: 12, height: 12 }} />
								{t("chat:promptEvolution.reject")}
							</button>
						</div>
					</div>
				)
			})}

			{feedback.kind !== "none" && (
				<div
					className="flex items-center gap-1"
					style={{
						padding: "1px 8px",
						marginTop: "2px",
						fontSize: "11px",
						opacity: 0.8,
						color:
							feedback.kind === "approved"
								? "var(--vscode-charts-green, #73c991)"
								: "var(--vscode-descriptionForeground)",
					}}>
					{feedback.kind === "approved" ? (
						<Check style={{ width: 11, height: 11 }} />
					) : (
						<X style={{ width: 11, height: 11 }} />
					)}
					<span>
						{feedback.kind === "approved"
							? t("chat:promptEvolution.approved", { title: feedback.label })
							: t("chat:promptEvolution.rejected", { title: feedback.label })}
					</span>
				</div>
			)}
		</div>
	)
}

PromptEvolutionPendingBar.displayName = "PromptEvolutionPendingBar"
export default memo(PromptEvolutionPendingBar)
