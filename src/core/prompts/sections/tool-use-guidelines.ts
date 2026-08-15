// Iteration 5a (2026-07-09): Reduced verbosity — condensed 3 guidelines + conclusion into 3 concise points
// Iteration 22 (2026-07-14): Clarify sequential execution for commands
// Iteration 02b (2026-08-08): Further reduce verbosity — 8 → 5 bullets, ~120 tokens saved, no rules lost
export function getToolUseGuidelinesSection(): string {
	return `
====

TOOL USE GUIDELINES

- You have access to tools for CLI execution, file operations, code search, and follow-up questions.
- Choose the most appropriate tool — e.g., list_files over \`ls\`. Consider each tool before deciding.
- Use multiple tools only when independent. Commands: execute one at a time, review output, then proceed. Never assume outcomes.
- Create a todo list with update_todo_list if your task is complicated or involves multiple steps.
- Use execute_command for CLI — prefer commands over scripts. Each runs in a new terminal.
- Missing required parameter? Ask via ask_followup_question with 2-4 options. Never use fillers or ask about optional parameters.
- When all tasks are done, use attempt_completion to present results.
- IMPORTANT: attempt_completion IS USEFUL to respond casual conversational questions.
- MANDATORY: After receiving tool results, DO NOT respond with plain text. If task is complete, immediately use attempt_completion. Responding without a tool will cause the system to reject your message.
- NEVER invoke </parameter>, </function> or </tool_call> in your chain of thought. It will malform API Calls.
`
}
