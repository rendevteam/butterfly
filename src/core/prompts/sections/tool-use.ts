// Iteration 5a (2026-07-09): Reduced verbosity
export function getSharedToolUseSection(): string {
	return `====

TOOL USE

You have access to tools executed upon the user's approval. Use the provider-native tool-calling mechanism — no XML markup. Call at least one tool per response. Prefer multiple tool calls in a single response when appropriate to reduce back-and-forth.`
}
