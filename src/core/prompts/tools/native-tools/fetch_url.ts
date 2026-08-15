// C6.01 (2026-08-15): fetch_url native tool definition
import type OpenAI from "openai"

const FETCH_URL_DESCRIPTION = `Fetch a URL and return its content as clean markdown (JS-rendered, no HTML noise).

- Use ONLY when the user explicitly asks to go deeper on a specific page or result or when the user provides a URL to read.
- Do NOT fetch automatically just because search_web returned results — answer from the search snippets unless the user asks for more depth. Fetching IS EXPENSIVE; avoid over-fetching.
- If the content is truncated and the missing part matters, re-fetch the same URL with a higher maxChars (max 20000).
- If a fetch fails (dead URL, timeout, or useless content), try a DIFFERENT URL from the search results. Max 3 fetch attempts per topic — after that, stop fetching and answer from the search snippets or use search_web to find the information elsewhere.

Parameters:
- url: (required) The full URL to fetch (https:// only).
- format: (optional) "markdown" (default) or "text". Null for default.
- maxChars: (optional) Maximum characters to return (5000-20000). Null for default (5000).

Examples:
{ "url": "https://vite.dev/guide/" }
{ "url": "https://bitcoin.org/es/faq", "maxChars": 20000 }`

export default {
	type: "function",
	function: {
		name: "fetch_url",
		description: FETCH_URL_DESCRIPTION,
		parameters: {
			type: "object",
			properties: {
				url: {
					type: "string",
					description: "The full URL to fetch (https:// only).",
				},
				format: {
					type: ["string", "null"],
					description: 'Output format: "markdown" (default) or "text". Null for default.',
				},
				maxChars: {
					type: ["integer", "null"],
					description: "Maximum characters to return (5000-20000). Null for default (5000).",
				},
			},
			required: ["url"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
