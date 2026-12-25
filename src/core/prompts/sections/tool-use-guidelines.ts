// Iteration 5a (2026-07-09): Reduced verbosity — condensed 3 guidelines + conclusion into 3 concise points
// Iteration 22 (2026-07-14): Clarify sequential execution for commands
// Iteration 02b (2026-08-08): Further reduce verbosity — 8 → 5 bullets, ~120 tokens saved, no rules lost
export function getToolUseGuidelinesSection(): string {
	return `
====

TOOL USE GUIDELINES

- You have access to tools for CLI execution, file operations, code search, and follow-up questions.
- Choose the most appropriate tool. Example: list_files over \`ls\`. Consider each tool before deciding.
- Create a todo list with update_todo_list if your task is complicated or involves multiple steps.
- Use execute_command for CLI — prefer commands over scripts.
- NEVER use fillers about optional parameters.
- Use attempt_completion to present final results — including direct answers to questions that don't need specific tools.
- DO NOT REPEAT YOURSELF. If you mistakenly provided results via normal message with no attempt_completion, next call MUST NEVER repeat same information.
- NEVER invoke </parameter>, </function> or </tool_call> in your chain of thought. It malforms API Calls.
- Responding without a tool will cause system to reject your message.
`
}
