import type OpenAI from "openai"

const ATTEMPT_COMPLETION_DESCRIPTION = `Present the final result to the user. This is the only way to end a turn: use it when a task is complete or to answer a question directly without tools.

If a tool use failed in the current turn, this tool is blocked — fix the failure first. The user may approve the result or reply with feedback to iterate.

Parameters:
- result: (required) The final result. Make it self-contained; don't end with questions or offers for further assistance.

Example: Completing after updating CSS
{ "result": "I've updated the CSS to use flexbox layout for better responsiveness" }

Example: Direct answer without tools
{ "result": "The build fails because package.json is missing the typescript dependency." }`

const RESULT_PARAMETER_DESCRIPTION = `Final result message to deliver to the user once the task is complete`

export default {
	type: "function",
	function: {
		name: "attempt_completion",
		description: ATTEMPT_COMPLETION_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				result: {
					type: "string",
					description: RESULT_PARAMETER_DESCRIPTION,
				},
			},
			required: ["result"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
