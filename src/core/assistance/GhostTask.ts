// C17.02 (2026-10-25): GhostTask — a headless, ephemeral Task that runs a
// delegated side-quest in parallel with the primary task, using the SAME tool
// engine (parser, dispatcher, tools, auto-approval).
//
// Why a full Task (vs a single chat completion):
// - 100% tool parity with the primary by construction (reuses presentAssistantMessage
//   + all BaseTool handlers). No re-implemented parser/dispatcher.
//
// Isolation guarantees (the ghost must NOT interfere with the primary):
// 1. NOT pushed onto the provider's clineStack → `getCurrentTask()` still returns the
//    primary, so the webview always renders the primary's clineMessages (no clobber).
// 2. Ephemeral: saveClineMessages() / saveApiConversationHistory() are no-ops → no
//    HistoryItem, no disk writes. The action summary is built from in-memory
//    apiConversationHistory, then the ghost is disposed.
// 3. Approval policy (overridden ask()):
//      - completion_result / command_output / followup / read-only tools → auto-approved
//      - write / execute → auto-approved iff `autoApproveAll`, else routed to a
//        dedicated approval channel surfaced in the primary's chat (user decides).
//
// Completion: attempt_completion → ask("completion_result") auto-approved → the base
// tool emits RooCodeEventName.TaskCompleted. The provider listens for that event, builds
// the one-line action summary from apiConversationHistory, and completes the job.

import { Task } from "../task/Task"
import { checkAutoApproval } from "../auto-approval"
import type { ClineAsk, ClineAskResponse, ClineSayTool, ToolProgressStatus } from "@ren-code/types"

/** Payload handed to the approval channel for a write/exec action needing user sign-off. */
export interface GhostApprovalRequest {
	askType: ClineAsk
	/** Human-readable description of the action (e.g. the command or tool json). */
	description: string
	/** Raw text passed to ask() (command string, or tool JSON). */
	text?: string
}

export type GhostApprovalHandler = (req: GhostApprovalRequest) => Promise<{ response: ClineAskResponse; text?: string; images?: string[] }>

/** Tools that are always read-only and never need approval, even in a ghost. */
const READ_ONLY_SAY_TOOLS = new Set<string>([
	"readFile",
	"listFiles",
	"listFilesTopLevel",
	"listFilesRecursive",
	"searchFiles",
	"codebaseSearch",
	"runSlashCommand",
])

export class GhostTask extends Task {
/** When true, write/execute actions are auto-approved without user sign-off. */
public autoApproveAll: boolean
/**
 * C18.01 (2026-10-25): scope control — when false, write tool actions are auto-denied
 * without prompting the user (the ghost makes forward progress without modifying files).
 */
public allowWrites: boolean
/**
 * C18.01 (2026-10-25): scope control — when false, execute_command actions are auto-denied
 * without prompting the user (the ghost cannot run shell commands).
 */
public allowCommands: boolean
/** Injected by the provider: routes write/exec approvals to the primary's chat. */
public approvalHandler: GhostApprovalHandler
// C17.04 (2026-10-25): live progress — the provider injects a handler that fires once
// per tool/command the ghost performs, so the primary's chat can show real-time activity.
// C18.03 (2026-10-25): includes running token totals so the card can show live cost.
public progressHandler?: (info: {
	action: string
	actionsCount: number
	actions: string[]
	tokensIn?: number
	tokensOut?: number
}) => void
/** Number of tool/command actions the ghost has performed (exposed for the final summary). */
public actionsCount = 0
// C17.05 (2026-10-25): the full running timeline of performed actions, so the webview can
// show a real "sub-chat" of what the secondary model is doing (accordion detail).
public actionLog: string[] = []
// C17.05 (2026-10-25): set when the user chose "Stop & Capture" (vs a hard abort). Lets
// finalizeGhostJob deliver whatever the ghost has so far as a partial result, as-is.
public stopRequested = false
// C18.06 (2026-10-25): hard cap on tool calls. When reached, the ghost stops and its
// partial result is captured (same behavior as Stop & Capture). undefined = no limit.
public maxActions?: number

constructor(opts: {
	autoApproveAll: boolean
	allowWrites?: boolean
	allowCommands?: boolean
	maxActions?: number
	approvalHandler: GhostApprovalHandler
	progressHandler?: (info: {
		action: string
		actionsCount: number
		actions: string[]
		tokensIn?: number
		tokensOut?: number
	}) => void
} & ConstructorParameters<typeof Task>[0]) {
	super(opts)
	this.autoApproveAll = opts.autoApproveAll
	this.allowWrites = opts.allowWrites ?? true
	this.allowCommands = opts.allowCommands ?? true
	this.maxActions = opts.maxActions
	this.approvalHandler = opts.approvalHandler
	this.progressHandler = opts.progressHandler
}

/**
 * C17.04 (2026-10-25): record a performed action and notify the progress handler.
 * Called from ask() for every tool/command so the user sees live activity.
 */
private emitProgress(action: string): void {
	this.actionsCount += 1
	this.actionLog.push(action)
	// C18.03 (2026-10-25): include current token usage in the progress payload.
	let tokensIn: number | undefined
	let tokensOut: number | undefined
	try {
		const { totalTokensIn, totalTokensOut } = this.getTokenUsage()
		tokensIn = totalTokensIn
		tokensOut = totalTokensOut
	} catch {
		// Best-effort; token tracking is optional.
	}
	try {
		this.progressHandler?.({ action, actionsCount: this.actionsCount, actions: [...this.actionLog], tokensIn, tokensOut })
	} catch {
		// Progress is best-effort; never let it break the ghost loop.
	}
	// C18.06 (2026-10-25): if we've hit the action cap, stop the ghost and capture
	// its partial result (same path as Stop & Capture).
	if (this.maxActions && this.actionsCount >= this.maxActions) {
		this.stopRequested = true
		void this.abortTask(true).catch(() => {})
	}
}

	/**
	 * Ephemeral: do not persist the ghost's cline messages or history item.
	 * The action summary is built from in-memory apiConversationHistory.
	 */
	protected override async saveClineMessages(): Promise<boolean> {
		return true
	}

	/**
	 * Ephemeral: do not write an orphan api_conversation_history.json to disk.
	 */
	protected override async saveApiConversationHistory(): Promise<boolean> {
		return true
	}

	/**
	 * Approval policy for the ghost. Read-only + followup + completion are always
	 * auto-approved. Write/exec are auto-approved iff autoApproveAll; otherwise they
	 * are routed to the user via the dedicated approval channel.
	 */
	public override async ask(
		type: ClineAsk,
		text?: string,
		partial?: boolean,
		progressStatus?: ToolProgressStatus,
		isProtected?: boolean,
	): Promise<{ response: ClineAskResponse; text?: string; images?: string[] }> {
		if (this.abort) {
			throw new Error(`[GhostTask#ask] task ${this.taskId}.${this.instanceId} aborted`)
		}

		// Streaming partial asks are an internal control signal — swallow them (the
		// complete ask will follow). Mirrors the base AskIgnoredError behavior.
		if (partial) {
			throw new (class extends Error {
				constructor() {
					super("ghost partial ask ignored")
					this.name = "AskIgnoredError"
				}
			})()
		}

		// Completion: auto-approve so the ghost terminates cleanly without user action.
		if (type === "completion_result") {
			return { response: "yesButtonClicked" }
		}

		// Non-blocking flow control (command_output) and clarifying questions: never block
		// the user on a background ghost. followup → yes; command_output → approve.
		if (type === "command_output") {
			return { response: "yesButtonClicked" }
		}
		if (type === "followup") {
			return { response: "yesButtonClicked" }
		}

		// Everything below (tool / command) goes through the approval policy.
		// Read-only tools are ALWAYS auto-approved (independent of autoApproveAll).
		if (type === "tool") {
			let tool: ClineSayTool | undefined
			try {
				tool = JSON.parse(text || "{}")
			} catch {
				tool = undefined
			}
			// C17.04 (2026-10-25): emit live progress for each tool action.
			if (tool) {
				const detail = "path" in tool && tool.path ? String(tool.path) : ""
				this.emitProgress(`${tool.tool}${detail ? ` ${detail}` : ""}`)
			}
			if (tool && READ_ONLY_SAY_TOOLS.has(tool.tool)) {
				return { response: "yesButtonClicked" }
			}
			// Write tool → gate.
			return this.gatedApproval("tool", text)
		}

		// command (execute) → gate.
		if (type === "command") {
			// C17.04 (2026-10-25): emit live progress for each command.
			this.emitProgress(`execute_command ${String(text ?? "").slice(0, 120)}`)
			return this.gatedApproval("command", text)
		}

		// Defensive: any other ask (mistake_limit, api_req_failed, use_mcp_server,
		// switch_mode, new_task, ...) should not occur in a headless ghost. Deny it
		// so the ghost makes forward progress instead of hanging on an unhandled UI ask.
		return { response: "noButtonClicked" }
	}

	/**
	 * Route a write/exec action through the approval gate:
	 * 1. If the action type is outside the allowed scope (allowWrites/allowCommands),
	 *    auto-deny immediately — no approval card, ghost makes forward progress.
	 * 2. If autoApproveAll is set, auto-approve.
	 * 3. Otherwise surface it to the user via the approval channel.
	 */
	private async gatedApproval(type: ClineAsk, text?: string): Promise<{ response: ClineAskResponse; text?: string; images?: string[] }> {
		// C18.01 (2026-10-25): scope gate — deny out-of-scope actions without user prompt.
		if (type === "tool" && !this.allowWrites) {
			return { response: "noButtonClicked" }
		}
		if (type === "command" && !this.allowCommands) {
			return { response: "noButtonClicked" }
		}
		if (this.autoApproveAll) {
			return { response: "yesButtonClicked" }
		}

		const description = this.describeAction(type, text)
		try {
			return await this.approvalHandler({ askType: type, description, text })
		} catch (error) {
			// If the approval channel is unavailable or times out, fail-safe: deny.
			console.error(`[GhostTask#ask] approval channel failed for ${type}:`, error)
			return { response: "noButtonClicked" }
		}
	}

	private describeAction(type: ClineAsk, text?: string): string {
		if (type === "command") {
			return `execute_command ${String(text ?? "").slice(0, 120)}`
		}
		if (type === "tool") {
			try {
				const tool = JSON.parse(text || "{}") as ClineSayTool
				const detail = "path" in tool && tool.path ? String(tool.path) : ""
				return `${tool.tool}${detail ? ` ${detail}` : ""}`
			} catch {
				return "tool"
			}
		}
		return String(text ?? type).slice(0, 120)
	}
}

export { checkAutoApproval }
