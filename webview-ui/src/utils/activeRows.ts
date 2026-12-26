import type { ClineMessage } from "@ren-code/types"

/**
 * C39.06 (2026-12-26): which chat rows describe something that is still in progress.
 *
 * One rule for every row, because "is it the last one?" is not enough: the row of an action stops
 * being the last one as soon as its result is sent to the model, but the action is not over until
 * the model answers. A step is made of the actions the model asked for in one request, and it stays
 * active until the next request brings something back.
 */

/** Rows the extension adds on its own. After a request, they do not mean the model has answered. */
const NOT_MODEL_OUTPUT = new Set<string>([
	"api_req_started",
	"api_req_finished",
	"api_req_retried",
	"api_req_retry_delayed",
	"api_req_rate_limit_wait",
	"api_req_deleted",
	"checkpoint_saved",
	"context_status",
	"condense_context",
	"condense_context_error",
	"sliding_window_truncation",
	"shell_integration_warning",
	"too_many_tools_warning",
	"user_feedback",
	"user_feedback_diff",
])

/** Asks that belong to an action: it is waiting for approval or running. */
const ACTION_ASKS = new Set<string>(["tool", "command", "command_output", "use_mcp_server"])

const isRequest = (row: ClineMessage) => row.say === "api_req_started"

function isRequestInFlight(row: ClineMessage): boolean {
	try {
		const { cost, cancelReason } = JSON.parse(row.text || "{}")
		return cost === undefined && cancelReason === undefined
	} catch {
		return false
	}
}

function lastRequestIndex(rows: ClineMessage[], before = rows.length): number {
	for (let index = before - 1; index >= 0; index--) {
		if (isRequest(rows[index])) {
			return index
		}
	}
	return -1
}

/**
 * @param rows - Rows as they are shown
 * @param lastMessage - Last message of the task, shown or not: it tells if the task has stopped
 * @returns Indexes of the rows in progress
 */
export function getActiveRows(rows: ClineMessage[], lastMessage: ClineMessage | undefined): Set<number> {
	const active = new Set<number>()

	if (rows.length === 0 || !lastMessage) {
		return active
	}

	if (lastMessage.type === "ask" && !ACTION_ASKS.has(lastMessage.ask ?? "")) {
		// The task waits for the user (question, finished, paused...): nothing is in progress,
		// except the agent being stuck, which is what that last row says.
		if (lastMessage.ask === "mistake_limit_reached") {
			active.add(rows.length - 1)
		}
		return active
	}

	const request = lastRequestIndex(rows)
	let stepStart = request + 1

	if (request >= 0 && isRequestInFlight(rows[request])) {
		active.add(request)

		const hasAnswer = rows
			.slice(request + 1)
			.some((row) => row.type === "ask" || !NOT_MODEL_OUTPUT.has(row.say ?? ""))
		if (!hasAnswer) {
			// The model is still working on the results of the previous step
			stepStart = lastRequestIndex(rows, request) + 1
		}
	}

	for (let index = stepStart; index < rows.length; index++) {
		active.add(index)
	}

	return active
}
