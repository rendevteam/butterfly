// C16.01 (2026-10-24): Context Budget Awareness — system prompt section.
// C17.01 (2026-10-25): Extended to also declare the <sysmsg type="assistance_result">
// policy. This is the single source of truth for the SYSTEM MESSAGES section.

export interface SystemMessagesSectionOptions {
	/** Include the <sysmsg type="context_budget"> policy. */
	contextBudget?: boolean
	/** C17.01 (2026-10-25): Include the <sysmsg type="assistance_result"> policy. */
	assistance?: boolean
}

export function getSystemMessagesSection(options: SystemMessagesSectionOptions = {}): string {
	const { contextBudget = false, assistance = false } = options

	if (!contextBudget && !assistance) {
		return ""
	}

	const parts: string[] = [
		"====",
		"SYSTEM MESSAGES",
		"====",
		"You may receive <sysmsg> tags in the conversation. These are automated system notifications, NOT user input. Do not respond to them unless the content explicitly instructs you to.",
	]

	if (contextBudget) {
		parts.push(
			`<sysmsg type="context_budget">:
- level="init": Your total token budget is announced. Informational only — no behavior change.
- level="mid" (50%): Half your budget is consumed. Continue working normally. Briefly note your usage to the user (one sentence).
- level="high" (75%): Critical budget level. Prioritize completing pending tasks over exploration. Suggest context condensation to the user (do NOT execute it yourself). If many tasks remain, use ask_followup_question to ask the user how to proceed with options: (a) document progress for a new session, (b) prioritize completion of critical items, (c) pause and leave work as-is, (d) a context-appropriate fourth option based on the current task.`,
		)
	}

	if (assistance) {
		parts.push(
			`<sysmsg type="assistance_result">:
- A side-quest you delegated to a secondary model (via ask_for_assistance) has finished. It ran in parallel with its own tools. Read the 'status' attribute:
		- status="completed": the payload is a one-line-per-action summary of what the secondary model actually did ("Actions performed: ..."), any "Errors encountered:", and a short "Result:". Read it to decide what (if anything) you need to do next — e.g. re-read files it edited, or run a command it changed. Do NOT redo work it already completed.
		- status="error": the secondary model failed or was interrupted (reason + actions-so-far included). Do NOT retry blindly; decide whether to perform the sub-task yourself or inform the user.
- These arrive asynchronously; you never need to wait for them. If you explicitly need a result before it arrives, use check_assistance(task_id).`.trim(),
		)
	}

	return parts.join("\n\n")
}

// Backward-compatible alias (C16 callers).
export function getContextBudgetSection(): string {
	return getSystemMessagesSection({ contextBudget: true })
}
