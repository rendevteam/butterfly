import type OpenAI from "openai"

const APPLY_DIFF_DESCRIPTION = `Apply precise, targeted modifications to an existing file using one or more search/replace blocks. This tool is for surgical edits only; the 'SEARCH' block must exactly match the existing content, including whitespace and indentation. To make multiple targeted changes, provide multiple SEARCH/REPLACE blocks in the 'diff' parameter. Use the 'read_file' tool first if you are not confident in the exact content to search for.`

// C11.05 (2026-08-26): concrete example + mandatory-opening-marker invariant (prevents dropped `<<<<<<< SEARCH`)
const DIFF_PARAMETER_DESCRIPTION = `A string containing one or more search/replace blocks defining the changes. Each block has these components in this exact order (markers and the separator on their own lines):

<<<<<<< SEARCH
:start_line:14
-------
const maxRetries = 3
=======
const maxRetries = 5
>>>>>>> REPLACE

For multiple changes, concatenate blocks (each starts with '<<<<<<< SEARCH' and ends with '>>>>>>> REPLACE').

CRITICAL:
- Every block MUST open with the exact line '<<<<<<< SEARCH' and close with the exact line '>>>>>>> REPLACE' (no extra characters). A missing OPENING '<<<<<<< SEARCH' line is a parse failure (it is not auto-repaired).
- The ':start_line:[line_number]' header is strongly recommended; exact syntax ':start_line:[integer]'. No shorthand like ':220' or ':start_line=220'.
- Copy the exact lines from the source file for a 100% match (whitespace, indentation, newlines).
- The separator '-------' is on its own line immediately after the ':start_line:' header.`

export const apply_diff = {
	type: "function",
	function: {
		name: "apply_diff",
		description: APPLY_DIFF_DESCRIPTION,
		parameters: {
			type: "object",
			properties: {
				path: {
					type: "string",
					description: "The path of the file to modify, relative to the current workspace directory.",
				},
				diff: {
					type: "string",
					description: DIFF_PARAMETER_DESCRIPTION,
				},
			},
			required: ["path", "diff"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
