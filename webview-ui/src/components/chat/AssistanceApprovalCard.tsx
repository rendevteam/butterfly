// C17.02 (2026-10-25): AssistanceApprovalCard — compact approval prompt for a
// background (ghost) assistance task's write/exec action.
//
// The ghost task runs in parallel with the primary task; when it attempts a
// write or command that is NOT auto-approved, the primary's chat surfaces this
// card so the user can approve or deny it. Read-only tools and followup
// questions are auto-approved by the ghost and never reach this card.
//
// C18.02 (2026-10-25): includes profile name and task snippet so the user
// knows which ghost is asking when multiple jobs are in flight.
import { memo } from "react"
import { useTranslation } from "react-i18next"
import { ShieldQuestion, Check, X } from "lucide-react"

import { Button } from "@/components/ui"

export interface AssistanceApprovalData {
	jobId: string
	askType: "tool" | "command" | string
	description: string
	/** C18.02 (2026-10-25): profile name, so the user knows which ghost is asking. */
	profile?: string
	/** C18.02 (2026-10-25): task snippet, for context when multiple jobs are in flight. */
	taskSnippet?: string
}

interface AssistanceApprovalCardProps {
	approval: AssistanceApprovalData
	onApprove: (jobId: string) => void
	onDeny: (jobId: string) => void
}

export const AssistanceApprovalCard = memo(({ approval, onApprove, onDeny }: AssistanceApprovalCardProps) => {
	const { t } = useTranslation()
	const { jobId, description, profile, taskSnippet } = approval

	return (
		<div
			data-testid="assistance-approval-card"
			className="mx-3 mb-1 flex items-start gap-2 rounded-md border px-3 py-1.5"
			style={{
				borderColor: "color-mix(in srgb, var(--rencode-chatrow-accent) 45%, transparent)",
				background: "color-mix(in srgb, var(--rencode-chatrow-accent) 10%, transparent)",
				minHeight: 40,
			}}>
			<ShieldQuestion className="mt-0.5 size-4 shrink-0" style={{ color: "var(--rencode-chatrow-accent)" }} />
			<div className="flex-1 min-w-0">
				<div className="text-xs font-medium" style={{ color: "var(--rencode-chatrow-accent)" }}>
					{t("chat:assistanceApproval.title")}
					{/* C18.02 (2026-10-25): show profile so the user knows which ghost is asking */}
					{profile && (
						<span className="ml-1.5 font-normal text-vscode-descriptionForeground">[{profile}]</span>
					)}
				</div>
				{taskSnippet && (
					<div className="truncate text-[11px] text-vscode-descriptionForeground" title={taskSnippet}>
						{t("chat:assistanceApproval.taskLabel")}: {taskSnippet}
					</div>
				)}
				<div className="break-words text-xs text-vscode-descriptionForeground">{description}</div>
			</div>
			<div className="flex shrink-0 items-center gap-1">
				<Button
					variant="outline"
					size="sm"
					className="h-6 px-2 text-xs"
					onClick={() => onDeny(jobId)}
					aria-label={t("chat:assistanceApproval.deny")}>
					<X className="size-3.5" />
				</Button>
				<Button
					size="sm"
					className="h-6 px-2 text-xs"
					onClick={() => onApprove(jobId)}
					aria-label={t("chat:assistanceApproval.approve")}>
					<Check className="size-3.5" />
					{t("chat:assistanceApproval.approve")}
				</Button>
			</div>
		</div>
	)
})

AssistanceApprovalCard.displayName = "AssistanceApprovalCard"
