import type OpenAI from "openai"

// Iteration 5a (2026-07-09): Removed mode references — unified "Ren" mode makes them obsolete. Reduced verbosity.
const ASK_FOLLOWUP_QUESTION_DESCRIPTION = `Ask the user an actionable question — for missing information or to confirm direction before a costly/irreversible step. Use it for every question; never in plain text.

Parameters:
- question: (required) A clear, specific question addressing the information needed.
- follow_up: (required) 2-4 suggested answers. Must be complete, actionable answers without placeholders.

Example: Gathering missing information
{ "question": "Which package manager should I use?", "follow_up": [{ "text": "npm" }, { "text": "pnpm" }] }

Example: Confirming direction after analysis
{ "question": "I found 3 issues in the code. How should I proceed?", "follow_up": [{ "text": "Fix all 3 now" }, { "text": "Fix only the critical one" }, { "text": "Analyze the rest first" }] }

Example: Choosing an approach before a costly step
{ "question": "The refactor can go two ways. Which do you prefer?", "follow_up": [{ "text": "Rewrite the module from scratch" }, { "text": "Incremental changes, keeping the current structure" }] }

Example: Mid-task decision point (pauses for input, doesn't end the turn like attempt_completion)
{ "question": "Tests pass but I found a performance issue. Fix it now or note it for later?", "follow_up": [{ "text": "Fix it now" }, { "text": "Note it for later and finish the main task first" }] }`

const QUESTION_PARAMETER_DESCRIPTION = `Clear, specific question addressing the information needed`

const FOLLOW_UP_PARAMETER_DESCRIPTION = `Required list of 2-4 suggested responses, each a complete and actionable answer`

const FOLLOW_UP_TEXT_DESCRIPTION = `Suggested answer the user can pick`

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
						},
						required: ["text"],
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
