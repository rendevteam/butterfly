// C17.02 (2026-10-25): buildActionSummary — extract a one-line-per-action
// summary from a ghost Task's apiConversationHistory.
//
// Design: the summary is BUILT MECHANICALLY from the history (no LLM call).
// Each tool_use → 1 line. Each failing tool_result → 1 error line.
// The final attempt_completion text is appended as a "result" section.
//
// Output format (what the primary model receives in <sysmsg>):
//
//   Actions performed:
//   - read_file src/main.ts
//   - search_files "foo" (3 matches)
//   - write_to_file src/helper.ts
//   - execute_command "pnpm build"
//   ⚠ Failed: edit_file src/broken.ts — "File not found"
//
//   Result: All files updated. Build passing.
//
// Errors are made explicit so the primary model can decide whether to retry
// or work around them.

import type { ApiMessage } from "../task-persistence/apiMessages"
import type { ToolName } from "@ren-code/types"

/**
 * Extract a concise, one-line-per-action summary from a ghost task's API
 * conversation history.
 *
 * @param history The complete apiConversationHistory of the ghost task.
 * @returns A formatted string suitable for injection as <sysmsg> content.
 */
export function buildActionSummary(history: ApiMessage[]): string {
	const actions: string[] = []
	const errors: string[] = []
	let completionText: string | null = null

	for (const msg of history) {
		// Collect tool_use blocks from assistant messages.
		if (msg.role === "assistant" && Array.isArray(msg.content)) {
			for (const block of msg.content as any[]) {
				if (block.type === "tool_use") {
					const line = formatToolAction(block.name, block.input)
					if (line) actions.push(line)

					// Capture attempt_completion result.
					if (block.name === "attempt_completion" && block.input?.result) {
						completionText = block.input.result
					}
				}
			}
		}

		// Collect tool_result blocks from user messages (for error detection).
		if (msg.role === "user" && Array.isArray(msg.content)) {
			for (const block of msg.content as any[]) {
				if (block.type === "tool_result" && block.is_error) {
					// Try to get the tool name from a preceding assistant message.
					const toolName = findPrecedingToolName(history, block.tool_use_id)
					const content = typeof block.content === "string"
						? block.content
						: Array.isArray(block.content)
							? block.content.map((c: any) => c.text ?? "").join(" ")
							: String(block.content)
					errors.push(
						`${toolName ?? "tool"} — ${content.slice(0, 200)}`,
					)
				}
			}
		}
	}

	// Build the output.
	const lines: string[] = []

	if (actions.length > 0) {
		lines.push("Actions performed:")
		for (const a of actions) lines.push(`- ${a}`)
	}

	if (errors.length > 0) {
		if (lines.length > 0) lines.push("")
		lines.push("Errors encountered:")
		for (const e of errors) lines.push(`- ${e}`)
	}

	if (completionText) {
		if (lines.length > 0) lines.push("")
		lines.push(`Result: ${completionText.slice(0, 500)}`)
	}

	if (lines.length === 0) {
		lines.push("(No actions performed.)")
	}

	return lines.join("\n")
}

/**
 * Format a single tool call as a one-line action description.
 */
function formatToolAction(name: string, input: Record<string, unknown>): string {
	switch (name) {
		case "read_file":
			return `read_file ${String(input.path ?? "")}`
		case "search_files":
			return `search_files "${String(input.regex ?? "").slice(0, 40)}" in ${String(input.path ?? ".")}`
		case "list_files":
			return `list_files ${String(input.path ?? ".")}`
		case "codebase_search":
			return `codebase_search "${String(input.query ?? "").slice(0, 40)}"`
		case "search_web":
			return `search_web "${String(input.query ?? "").slice(0, 60)}"`
		case "fetch_url":
			return `fetch_url ${String(input.url ?? "").slice(0, 80)}`
		case "write_to_file":
			return `write_to_file ${String(input.path ?? "")}`
		case "apply_diff":
			return `apply_diff ${String(input.path ?? "")}`
		case "execute_command":
			return `execute_command "${String(input.command ?? "").slice(0, 80)}"`
		case "read_command_output":
			return `read_command_output ${String(input.artifact_id ?? "")}`
		case "ask_followup_question":
			return `ask_followup_question "${String(input.question ?? "").slice(0, 60)}"`
		case "attempt_completion":
			return "attempt_completion"
		case "update_todo_list":
			return "update_todo_list"
		case "ask_for_assistance":
			return `ask_for_assistance "${String(input.task ?? "").slice(0, 60)}"`
		case "check_assistance":
			return `check_assistance ${String(input.task_id ?? "")}`
		case "run_slash_command":
			return `run_slash_command ${String(input.command ?? "")}`
		case "skill":
			return `skill ${String(input.skill ?? "")}`
		case "generate_image":
			return "generate_image"
		default:
			// For MCP tools and custom tools.
			const args = Object.entries(input ?? {})
				.map(([k, v]) => `${k}=${String(v).slice(0, 30)}`)
				.slice(0, 3)
				.join(", ")
			return `${name}${args ? ` (${args})` : ""}`
	}
}

/**
 * Find the tool name for a given tool_use_id by scanning assistant messages.
 */
function findPrecedingToolName(history: ApiMessage[], toolUseId: string): string | undefined {
	for (let i = history.length - 1; i >= 0; i--) {
		const msg = history[i]
		if (msg.role === "assistant" && Array.isArray(msg.content)) {
			for (const block of msg.content as any[]) {
				if (block.type === "tool_use" && block.id === toolUseId) {
					return block.name
				}
			}
		}
	}
	return undefined
}
