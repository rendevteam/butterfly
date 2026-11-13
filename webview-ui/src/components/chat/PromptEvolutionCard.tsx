import { memo } from "react"
import { useTranslation } from "react-i18next"
import { Dna } from "lucide-react"
import { safeJsonParse } from "@roo/core"
import { vscode } from "@/utils/vscode"

export interface AgentEvolveEntry {
	section: string
	title: string
	instruction: string
	rationale: string
	taskId?: string
}

/**
 * C25.01 (2026-11-07): Agent Evolution — chat card that renders a durable
 * directive the agent proposed via `agent_evolve`. The user approves,
 * rejects, or edits it. Approval persists via `promptEvolutionApprove`
 * (handled by ClineProvider → `persistPromptEvolutionEntries`); rejection
 * is a no-op on state (the entry was never written).
 *
 * LECCIÓN C25.3: `message.text` is VALID JSON (not markdown) — the tool's
 * `task.say()` emits `JSON.stringify({...})`. Parsed here with a try/catch
 * so a malformed payload degrades to "show raw text" instead of throwing.
 */
interface PromptEvolutionCardProps {
	messageText: string
	/** ts de la fila (para resolverla desde el click). */
	ts?: number
	/** C25.01: si ya fue aprobada/rechazada, se muestra feedback en vez de botones. */
	resolved?: "approved" | "rejected"
	/** C25.01: resolver la propuesta (el caller gestiona postMessage + estado). */
	onApprove?: (ts: number, entry: AgentEvolveEntry) => void
	onReject?: (ts: number, entry: AgentEvolveEntry) => void
}

const PromptEvolutionCard = memo(({ messageText, ts, resolved, onApprove, onReject }: PromptEvolutionCardProps) => {
	const { t } = useTranslation()

	let data: AgentEvolveEntry | undefined = undefined
	try {
		if (messageText) data = safeJsonParse<AgentEvolveEntry>(messageText)
	} catch {}

	if (!data) {
		// Defensive: render raw text if the payload is not parseable JSON.
		return (
			<div style={{ padding: "4px 0" }}>
				<span style={{ opacity: 0.8, fontSize: "var(--rencode-chatrow-status-size, 12px)" }}>{messageText}</span>
			</div>
		)
	}

	// C25.01: resolver via callback (gestiona postMessage + estado en ChatView).
	// Si no hay callback, degrada al postMessage directo (comportamiento legacy).
	const approve = () => {
		if (onApprove && ts !== undefined) {
			onApprove(ts, data)
			return
		}
		vscode.postMessage({
			type: "promptEvolutionApprove",
			payload: {
				section: data.section,
				title: data.title,
				instruction: data.instruction,
				rationale: data.rationale,
			},
		})
	}

	const reject = () => {
		if (onReject && ts !== undefined) {
			onReject(ts, data)
			return
		}
		vscode.postMessage({
			type: "promptEvolutionReject",
			payload: {
				section: data.section,
				title: data.title,
				instruction: data.instruction,
				rationale: data.rationale,
			},
		})
	}

	// C25.01: mini-feedback no invasivo cuando ya se resuelve (aprobada/rechazada).
	const resolvedLabel =
		resolved === "approved"
			? t("chat:promptEvolution.approved", { title: data.title })
			: resolved === "rejected"
				? t("chat:promptEvolution.rejected", { title: data.title })
				: null

	return (
		<div style={{ padding: "4px 0" }}>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: "8px",
					background: "var(--rencode-surface-chip-bg)",
					border: "1px solid var(--rencode-surface-border)",
					borderRadius: "6px",
					padding: "10px 12px",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: "var(--rencode-chatrow-header-gap, 8px)" }}>
					<Dna className="rencode-chatrow-icon" style={{ width: 16, height: 16 }} />
					<span style={{ fontSize: "var(--rencode-chatrow-status-size, 12px)", fontWeight: 500 }}>
						{t("chat:promptEvolution.title")}
					</span>
				</div>

				<div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
					<div style={{ display: "flex", gap: "8px" }}>
						<span style={{ fontSize: "11px", opacity: 0.6, minWidth: "48px" }}>{t("chat:promptEvolution.section")}</span>
						<span style={{ fontSize: "12px", opacity: 0.9 }}>{data.section}</span>
					</div>
					<div style={{ display: "flex", gap: "8px" }}>
						<span style={{ fontSize: "11px", opacity: 0.6, minWidth: "48px" }}>{t("chat:promptEvolution.instruction")}</span>
						<span style={{ fontSize: "12px", opacity: 0.95 }}>{data.instruction}</span>
					</div>
					<div style={{ display: "flex", gap: "8px" }}>
						<span style={{ fontSize: "11px", opacity: 0.6, minWidth: "48px" }}>{t("chat:promptEvolution.rationale")}</span>
						<span style={{ fontSize: "12px", opacity: 0.85, fontStyle: "italic" }}>{data.rationale}</span>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
					{resolved ? (
						// C25.01: feedback no invasivo (reemplaza a los botones).
						<span
							style={{
								fontSize: "12px",
								opacity: 0.9,
								color:
									resolved === "approved"
										? "var(--vscode-charts-green, #73c991)"
										: "var(--vscode-descriptionForeground)",
							}}>
							{resolvedLabel}
						</span>
					) : (
						<>
							<button
								onClick={approve}
								style={{
									background: "var(--rencode-button-secondary-background, transparent)",
									border: "1px solid var(--rencode-button-secondary-border, transparent)",
									color: "var(--rencode-button-foreground)",
									borderRadius: "4px",
									padding: "2px 10px",
									fontSize: "12px",
									cursor: "pointer",
								}}
							>
								{t("chat:promptEvolution.approve")}
							</button>
							<button
								onClick={reject}
								style={{
									background: "var(--rencode-button-secondary-background, transparent)",
									border: "1px solid var(--rencode-button-secondary-border, transparent)",
									color: "var(--rencode-button-foreground)",
									borderRadius: "4px",
									padding: "2px 10px",
									fontSize: "12px",
									cursor: "pointer",
									opacity: 0.7,
								}}
							>
								{t("chat:promptEvolution.reject")}
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	)
})

PromptEvolutionCard.displayName = "PromptEvolutionCard"
export default memo(PromptEvolutionCard)
