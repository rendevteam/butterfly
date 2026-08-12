import type OpenAI from "openai"

const SEARCH_WEB_DESCRIPTION = `Search the web for real-time information. Use this tool IMMEDIATELY when the user asks you to search the web, look up information, find a website, or asks about current events. Do NOT ask for clarification first — use the tool directly with the user's request.

CRITICAL TOOL USE RULE: After receiving results, you MUST use the attempt_completion tool to deliver your final answer. Do NOT respond with plain text and then attempt_completion. The correct flow is: search_web → (analyze results) → attempt_completion.

Guidelines:
- Analyze ALL results before searching again. Synthesize what you have instead of searching more.
- If results contain sufficient information, use attempt_completion immediately.
- Use concise, focused queries for better results.
- Do not search more than 3 times on the same topic.
- Recommended engines: "google" or "duckduckgo" (avoid bing — poor quality for Spanish/Chile queries).

Parameters:
- query: (required) The search query. Be specific and concise.
- engines: (optional) Comma-separated list of search engines (e.g. "google,duckduckgo"). Leave null for default.
- limit: (optional) Maximum number of results (1-20). Leave null for default.

Example:
{ "query": "TypeScript 5.9 new features" }
{ "query": "dirección veterinaria Ramón Cruz Macul", "engines": "google", "limit": 10 }`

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
					description: "Comma-separated list of search engines (e.g. 'google,bing,duckduckgo'). Null for default.",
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
