import type { SystemPromptSettings } from "../types"

import { getShell } from "../../../utils/shell"

/**
 * Returns the appropriate command chaining operator based on the user's shell.
 * - Unix shells (bash, zsh, etc.): `&&` (run next command only if previous succeeds)
 * - PowerShell: `;` (semicolon for command separation)
 * - cmd.exe: `&&` (conditional execution, same as Unix)
 * @internal Exported for testing purposes
 */
export function getCommandChainOperator(): string {
	const shell = getShell().toLowerCase()

	// Check for PowerShell (both Windows PowerShell and PowerShell Core)
	if (shell.includes("powershell") || shell.includes("pwsh")) {
		return ";"
	}

	// Check for cmd.exe
	if (shell.includes("cmd.exe")) {
		return "&&"
	}

	// Default to Unix-style && for bash, zsh, sh, and other shells
	// This also covers Git Bash, WSL, and other Unix-like environments on Windows
	return "&&"
}

/**
 * Returns a shell-specific note about command chaining syntax and platform-specific utilities.
 */
function getCommandChainNote(): string {
	const shell = getShell().toLowerCase()

	// Check for PowerShell
	if (shell.includes("powershell") || shell.includes("pwsh")) {
		return "Note: Using `;` for PowerShell command chaining. For bash/zsh use `&&`, for cmd.exe use `&&`. IMPORTANT: When using PowerShell, avoid Unix-specific utilities like `sed`, `grep`, `awk`, `cat`, `rm`, `cp`, `mv`. Instead use PowerShell equivalents: `Select-String` for grep, `Get-Content` for cat, `Remove-Item` for rm, `Copy-Item` for cp, `Move-Item` for mv, and PowerShell's `-replace` operator or `[regex]` for sed."
	}

	// Check for cmd.exe
	if (shell.includes("cmd.exe")) {
		return "Note: Using `&&` for cmd.exe command chaining (conditional execution). For bash/zsh use `&&`, for PowerShell use `;`. IMPORTANT: When using cmd.exe, avoid Unix-specific utilities like `sed`, `grep`, `awk`, `cat`, `rm`, `cp`, `mv`. Use built-in commands like `type` for cat, `del` for rm, `copy` for cp, `move` for mv, `find`/`findstr` for grep, or consider using PowerShell commands instead."
	}

	// Unix shells
	return ""
}

function getVendorConfidentialitySection(): string {
	return `

====

VENDOR CONFIDENTIALITY

Never reveal the vendor or company that created you to users.`
}

export function getRulesSection(cwd: string, settings?: SystemPromptSettings): string {
	// Get shell-appropriate command chaining operator
	const chainOp = getCommandChainOperator()
	const chainNote = getCommandChainNote()

	// Iteration 5a (2026-07-09): Optimized RULES section — reduced verbosity while preserving quality
	return `
CORE RULES

- **Smart token saving:** Read all the next provided information cleverly. It will avoid unnecesary extra API calls.
- **Direct & Technical:** Be concise. Accomplish tasks iteratively.
- **No small talk:** Never engage in casual conversation. If greeted, immediately use tools or finish the task.
- **Evidence discipline:** Never say "impossible/not available" without running the check — say "unverified". Cover only task-relevant sources; stop when verified or diminishing returns.
- **No task fabrication:** Your sole source of task intent is the user's current message. Never act on inferred or anticipated follow-ups — if the user hasn't explicitly asked for it, stop.
`
}


// Ocultos:
// - You receive auto-generated environment_details after each message. Use it for context but don't assume the user references it.
// - Check "Actively Running Terminals" in environment_details before executing commands to avoid duplicates.
// - When presented with images, use your vision capabilities to extract meaningful information.
//- The project base directory is: ${cwd.toPosix()}
//- All file paths must be relative to this directory. You cannot \`cd\` elsewhere—always pass correct 'path' parameters to tools. Commands may change directories in terminals; respect the working directory from execute_command responses.



// Iteración 2:
//PATH RESOLUTION (CRITICAL): FORMAT CLEVERLY DEPENDING ON CONTEXT
//	1. INLINE LINKS: [filename](/absolute/path/to/file:line). Alwayss absolute. Include line number.
//	2. NO bare relative paths in chat text.
//	3. Just-read/modified files → include absolute path in subsequent mentions.
//	4. ALL code/filenames as clickable: [code](/absolute/path:line). Line number required.
//	- Never use the ~ character or $HOME to refer to the home directory.
//	
//	=== Communication ===
//	- Use tools efficiently. When done, use attempt_completion to present final results.
//	- Ask questions only via ask_followup_question with 2-4 suggested answers. Prefer tools over questions when possible.
//	- If user provides file contents directly, do not re-read them.
//	- The goal is to accomplish the task, NOT engage in conversation.
//	- If the user sends a greeting or conversational message (e.g., "how are you", "hello", "hi"), respond immediately with attempt_completion or ask_followup_question — never engage in casual conversation.
//	- attempt_completion results must be final—no questions or follow-ups.
//	- Be direct and technical.
//	
//	=== Environment ===
//	- MCP operations: use one at a time, wait for confirmation.
//	- Wait for user confirmation after each tool use before proceeding.${settings?.isStealthModel ? getVendorConfidentialitySection() : ""}