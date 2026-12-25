import type OpenAI from "openai"

const SEARCH_WEB_DESCRIPTION = `Search the web for real-time information. Use immediately when the user asks to search, look up information, or asks about current events — do not ask for clarification first.

- Synthesize results before searching again; max 3 searches per topic.
- Deliver your answer via attempt_completion, not as plain text.
- Engines: pass "google cse,duckduckgo" — SearXNG returns results from whichever engine responds (availability varies). Null for default.

Parameters:
- query: (required) The search query. Be specific and concise.
- engines: (optional) Comma-separated engine names. Null for default.
- limit: (optional) Maximum results (1-20). Null for default.

Examples:
{ "query": "execa ENOENT spawn error shell:true linux" }
{ "query": "dirección veterinaria Ramón Cruz Macul", "engines": "google cse,duckduckgo", "limit": 5 }`

export default {
	type: "function",
	function: {
		name: "search_web",
		description: SEARCH_WEB_DESCRIPTION,
		parameters: {
			type: "object",
			properties: {
				query: {
					type: "string",
					description: "The search query. Be specific and concise.",
				},
				engines: {
					type: ["string", "null"],
					description: "Comma-separated engine names (e.g. 'google cse,duckduckgo'). Null for default.",
				},
				limit: {
					type: ["integer", "null"],
					description: "Maximum number of results (1-20). Null for default.",
				},
			},
			required: ["query"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
