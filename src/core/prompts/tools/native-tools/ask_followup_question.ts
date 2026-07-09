import type OpenAI from "openai"

// Iteration 5a (2026-07-09): Removed mode references — unified "Ren" mode makes them obsolete. Reduced verbosity.
const ASK_FOLLOWUP_QUESTION_DESCRIPTION = `Ask the user an actionable question to gather additional information needed to complete the task.

Parameters:
- question: (required) A clear, specific question addressing the information needed.
- follow_up: (required) 2-4 suggested answers. Must be complete, actionable answers without placeholders.

Example:
{ "question": "What is the path to the config file?", "follow_up": [{ "text": "./src/config.json" }, { "text": "./config.json" }] }`

const QUESTION_PARAMETER_DESCRIPTION = `Clear, specific question addressing the information needed`

const FOLLOW_UP_PARAMETER_DESCRIPTION = `Required list of 2-4 suggested responses, each a complete and actionable answer`

const FOLLOW_UP_TEXT_DESCRIPTION = `Suggested answer the user can pick`

// Iteration 5a: Mode parameter retained in schema for backward compatibility but no longer referenced in descriptions
const FOLLOW_UP_MODE_DESCRIPTION = `Optional mode slug for mode switching`

export default {
	type: "function",
	function: {
		name: "ask_followup_question",
		description: ASK_FOLLOWUP_QUESTION_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				question: {
					type: "string",
					description: QUESTION_PARAMETER_DESCRIPTION,
				},
				follow_up: {
					type: "array",
					description: FOLLOW_UP_PARAMETER_DESCRIPTION,
					items: {
						type: "object",
						properties: {
							text: {
								type: "string",
								description: FOLLOW_UP_TEXT_DESCRIPTION,
							},
							mode: {
								type: ["string", "null"],
								description: FOLLOW_UP_MODE_DESCRIPTION,
							},
						},
						required: ["text", "mode"],
						additionalProperties: false,
					},
					minItems: 1,
					maxItems: 4,
				},
			},
			required: ["question", "follow_up"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
