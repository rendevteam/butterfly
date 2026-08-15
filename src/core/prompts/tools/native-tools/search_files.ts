import type OpenAI from "openai"

const SEARCH_FILES_DESCRIPTION = `Search for a regex pattern across files, returning each match with surrounding context.

Scope your search to keep results manageable: use a specific regex, a narrow directory, and a file_pattern to limit file types. If a search returns too many results, refine it (narrow the regex, path, or file_pattern) rather than processing them all.

Parameters:
- path: (required) The directory to search (relative to the workspace). Searched recursively.
- regex: (required) The pattern to search for. Uses Rust regex syntax.
- file_pattern: (optional) Glob to filter files (e.g., '*.ts'). Null to search all files.

Example: Finding function definitions in JavaScript files
{ "path": "src", "regex": "function\\s+\\w+", "file_pattern": "*.js" }`

const PATH_PARAMETER_DESCRIPTION = `Directory to search recursively, relative to the workspace`

const REGEX_PARAMETER_DESCRIPTION = `Rust-compatible regular expression pattern to match`

const FILE_PATTERN_PARAMETER_DESCRIPTION = `Optional glob to limit which files are searched (e.g., *.ts)`

export default {
	type: "function",
	function: {
		name: "search_files",
		description: SEARCH_FILES_DESCRIPTION,
		strict: true,
		parameters: {
			type: "object",
			properties: {
				path: {
					type: "string",
					description: PATH_PARAMETER_DESCRIPTION,
				},
				regex: {
					type: "string",
					description: REGEX_PARAMETER_DESCRIPTION,
				},
				file_pattern: {
					type: ["string", "null"],
					description: FILE_PATTERN_PARAMETER_DESCRIPTION,
				},
			},
			required: ["path", "regex", "file_pattern"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
