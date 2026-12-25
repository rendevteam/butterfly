import type OpenAI from "openai"

const UPDATE_TODO_LIST_DESCRIPTION = `Replace the entire TODO list with an updated checklist. Always provide the full list — the system overwrites the previous one, so keep every unfinished task unless told to remove it.

Checklist format:
- Single-level markdown (no nesting or subtasks), in intended execution order
- Status: [ ] (pending), [x] (completed), [-] (in progress)

Mark a task completed only when fully done; add new actionable items as you discover them.

Example: Initial task list
{ "todos": "[x] Analyze requirements\\n[x] Design architecture\\n[-] Implement core logic\\n[ ] Write tests\\n[ ] Update documentation" }

Example: After completing implementation
{ "todos": "[x] Analyze requirements\\n[x] Design architecture\\n[x] Implement core logic\\n[-] Write tests\\n[ ] Update documentation\\n[ ] Add performance benchmarks" }

Use for multi-step or complex work that benefits from progress tracking. Skip it for single trivial tasks or purely conversational requests.`

const TODOS_PARAMETER_DESCRIPTION = `The complete, updated markdown checklist in execution order`

export default {
	type: "function",
	function: {
		name: "update_todo_list",
		description: UPDATE_TODO_LIST_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				todos: {
					type: "string",
					description: TODOS_PARAMETER_DESCRIPTION,
				},
			},
			required: ["todos"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
