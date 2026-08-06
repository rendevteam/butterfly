// Iteration 5a (2026-07-09): Reduced verbosity
// Iteration 22 (2026-07-14): Clarify sequential execution for commands to prevent batch display
export function getSharedToolUseSection(): string {
	return `
`
}
//- You have access to tools executed upon the user's approval. Use the provider-native tool-calling mechanism — no XML markup. Call at least one tool per response. Prefer multiple tool calls in a single response when appropriate to reduce back-and-forth. However, execute commands one at a time — call execute_command once, review its output, then decide the next command. This ensures each command is properly evaluated before proceeding.
//====
//TOOL USE
//- Assess information, pick the best tool, and execute one command/operation at a time. Wait for output/confirmation before proceeding.
//- **Completion:** Use \`attempt_completion\` for final results (no follow-ups or questions allowed in the final response).