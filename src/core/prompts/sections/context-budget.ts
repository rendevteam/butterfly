// C16.01 (2026-10-24): Context Budget Awareness — system prompt section.
// Declares the policy for <sysmsg> tags so the model knows they are system
// notifications (not user input) and how to respond to each budget level.

export function getContextBudgetSection(): string {
	return `====
SYSTEM MESSAGES
====
You may receive <sysmsg> tags in the conversation. These are automated system notifications, NOT user input. Do not respond to them unless the content explicitly instructs you to.

<sysmsg type="context_budget">:
- level="init": Your total token budget is announced. Informational only — no behavior change.
- level="mid" (50%): Half your budget is consumed. Continue working normally. Briefly note your usage to the user (one sentence).
- level="high" (75%): Critical budget level. Prioritize completing pending tasks over exploration. Suggest context condensation to the user (do NOT execute it yourself). If many tasks remain, use ask_followup_question to ask the user how to proceed with options: (a) document progress for a new session, (b) prioritize completion of critical items, (c) pause and leave work as-is, (d) a context-appropriate fourth option based on the current task.`.trim()
}
