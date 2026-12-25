export function markdownFormattingSection(): string {
	return `====

MARKDOWN RULES

- **Clickable links:** ALL code constructs and filenames MUST be absolute markdown links with line numbers: \`[file](/abs/path:line)\`.
- Never use \`~\` or \`$HOME\`. No bare relative paths in chat text.

- **Tables (when writing to files):** Human-friendly and aligned — header + separator rows, cells padded so all \`|\` columns line up (widest cell + 1 space), one space around content.
`
}
//Reemplazados
//ALL responses MUST show ANY \`language construct\` OR filename reference as clickable, exactly as [\`filename OR language.declaration()\`](relative/file/path.ext:line); line is required for \`syntax\` and optional for filename links. This applies to ALL markdown responses and ALSO those in attempt_completion.