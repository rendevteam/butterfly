// C25.01 (2026-11-07): Agent Evolve — system prompt section.
// Injected only when agent_evolve is enabled. The section lists the approved
// entries (section, title, instruction, rationale) capped by maxTokens with
// LRU rotation. The entries only change on explicit user approval/removal, so
// the section is stable across turns within a session (it does not churn the
// prompt cache on every message).
export interface PromptEvolutionEntry {
	/** Target section of the system prompt this entry augments. */
	section: string
	/** Short label for the entry (one phrase, no period). */
	title: string
	/** The durable instruction, in imperative form. */
	instruction: string
	/** Why this entry exists (the observed gap or rework it prevents). */
	rationale: string
}

export interface PromptEvolutionSectionOptions {
	entries: PromptEvolutionEntry[]
	/** Maximum token budget for the section (rotation drops oldest entries past it). */
	maxTokens: number
}

/**
 * Renders the "PROMPT EVOLUTION" section from the approved entries.
 *
 * Returns an empty string when there are no entries, so the caller can inline
 * the section without branching (same pattern as `getBuildSummarySection`).
 *
 * Rotation: entries are stored in insertion order (newest last). We keep the
 * most recent entries that fit within `maxTokens` (the "LRU" direction:
 * oldest are dropped first), so a long-lived set still renders the freshest
 * guidance within budget.
 *
 * Token estimate: ~4 chars per token (the project-wide heuristic).
 */
export function getPromptEvolutionSection(options: PromptEvolutionSectionOptions): string {
	const { entries, maxTokens } = options

	const budget = Math.max(200, Math.floor(maxTokens || 0))

	const costOf = (e: PromptEvolutionEntry) =>
		Math.round(((e.title ?? "") + " " + (e.instruction ?? "") + " " + (e.rationale ?? "")).length / 4)

	// Walk from newest to oldest, keeping the most recent that fit.
	const kept: PromptEvolutionEntry[] = []
	let total = 0
	for (let i = (entries?.length ?? 0) - 1; i >= 0; i--) {
		const e = entries![i]
		const c = costOf(e)
		if (total + c > budget) {
			break
		}
		kept.push(e)
		total += c
	}

	// Render in original (oldest → newest) order for stable diffs.
	const lines = kept
		.slice()
		.reverse()
		.map(
			(e) =>
				`- **[${e.section}]** ${e.title}\n  ${e.instruction} — _${e.rationale}_`,
		)

	// Always include the capability declaration so the model knows "prompt evolution"
	// is an available feature even before the first entry is approved. This is the
	// static text that maps the user phrase "use prompt evolution" to the agent_evolve
	// tool — without it the model has no in-prompt signal and tries to grep for it.
	const header = `====
PROMPT EVOLUTION
====
You have the agent_evolve tool (feature name: "prompt evolution"). Call it during a task when you observe a reusable pattern — a rule the user keeps repeating, a correction that recurs, or a missing capability description — that, if codified, would make the next turn faster or safer. Each call proposes EXACTLY ONE entry: { section (the system-prompt section it augments, e.g. OBJECTIVE / RULES / TOOL_USE / SKILLS), title (≤ 8 words, no trailing period), instruction (the durable imperative form), rationale (the observed gap, one clause) }. The user sees a card in the chat and can approve or reject. Approved entries become durable directives below and apply for the lifetime of the session. Do NOT call it for one-off preferences or for things this prompt already covers.`

	if (lines.length === 0) {
		return header
	}

	return `${header}\n\nApproved directives (take precedence over conflicting guidance above):\n${lines.join("\n")}`
}
