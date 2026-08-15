import type OpenAI from "openai"

const WRITE_TO_FILE_DESCRIPTION = `Write content to a file, creating it (and any needed directories) or overwriting it if it exists. Use it for new files or intentional full rewrites; for edits to existing files prefer surgical editing tools (e.g., apply_diff) — faster, handles large files. You do not need to display the content before calling the tool.

When creating a new project, organize all new files within a dedicated project directory unless the user specifies otherwise.

Example: Writing a configuration file
{ "path": "frontend-config.json", "content": "{\\n  \\"apiEndpoint\\": \\"https://api.example.com\\",\\n  \\"theme\\": {\\n    \\"primaryColor\\": \\"#007bff\\"\\n  }\\n}" }`

const PATH_PARAMETER_DESCRIPTION = `The path of the file to write to (relative to the current workspace directory)`

const CONTENT_PARAMETER_DESCRIPTION = `The COMPLETE content of the file — no truncation, placeholders ('// rest of code unchanged'), or omissions; a partial write leaves broken code. Do not include line numbers.`

export default {
	type: "function",
	function: {
		name: "write_to_file",
		description: WRITE_TO_FILE_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				path: {
					type: "string",
					description: PATH_PARAMETER_DESCRIPTION,
				},
				content: {
					type: "string",
					description: CONTENT_PARAMETER_DESCRIPTION,
				},
			},
			required: ["path", "content"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
