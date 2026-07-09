// Iteration 5a (2026-07-09): Reduced verbosity — condensed 3 guidelines + conclusion into 3 concise points
export function getToolUseGuidelinesSection(): string {
	return `# Tool Use Guidelines

1. Assess what information you have vs. what you need.
2. Choose the most appropriate tool — e.g., list_files is more effective than \`ls\`. Consider each available tool before deciding.
3. Use multiple tools in a single message when appropriate. Each tool use must be informed by previous results — never assume outcomes.`
}
