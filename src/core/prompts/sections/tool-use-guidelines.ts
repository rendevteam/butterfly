// Iteration 5a (2026-07-09): Reduced verbosity — condensed 3 guidelines + conclusion into 3 concise points
// Iteration 22 (2026-07-14): Clarify sequential execution for commands
export function getToolUseGuidelinesSection(): string {
	return `
====

TOOL USE GUIDELINES

1. Assess what information you have vs. what you need.
2. Choose the most appropriate tool — e.g., list_files is more effective than \`ls\`. Consider each available tool before deciding.
3. Use multiple tools in a single response only when they are independent of each other. For commands, always execute one at a time: run a command, review its output, then decide the next step. Never assume command outcomes.
4. If a required parameter is missing, ask the user via ask_followup_question — never use fillers. DO NOT ask about optional parameters.
5. When done, use attempt_completion to present final results.
`
}
