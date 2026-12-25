// C17.01 (2026-10-25): check_assistance native tool — poll the status/result of a previously
// requested parallel assistance task.
import type OpenAI from "openai"

const CHECK_ASSISTANCE_DESCRIPTION = `Poll the status of a previously requested parallel assistance task (from ask_for_assistance). Use only when you need the result NOW and the <sysmsg type="assistance_result"> has not arrived yet. Normally the result arrives on its own; prefer continuing your work over polling.

Returns { status:"pending" } if it is still running, { status:"completed", result } if it finished, or { status:"error", error } if it failed.`

const TASK_ID_PARAMETER_DESCRIPTION = `The task_id returned by ask_for_assistance (e.g. "as-001")`

export default {
	type: "function",
	function: {
		name: "check_assistance",
		description: CHECK_ASSISTANCE_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				task_id: {
					type: "string",
					description: TASK_ID_PARAMETER_DESCRIPTION,
				},
			},
			required: ["task_id"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
