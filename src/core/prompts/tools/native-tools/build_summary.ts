// C20.01 (2026-10-27): build_summary native tool — "Resumen Dinámico".
// Instead of a one-shot, expensive condense that loses structure, the model
// incrementally APPENDS the relevant events of the session to a local markdown
// artifact (one small write per turn, no LLM call, no read of the artifact).
// The artifact is the continuity source: a future session reads it once to
// re-anchor the task.
//
// The tool is built by a factory so the configured `detail` level can be baked
// into the description (same approach as C17.03 for ask_for_assistance).
import type OpenAI from "openai"

const CONCISE_GUIDANCE =
	"Keep each entry to ONE short phrase (a single clause). Capture the decision and its one-line reason, or the rule, or the bug+fix. No elaboration."

const DETAILED_GUIDANCE =
	"Each entry may be a short paragraph. In addition to WHAT happened, include WHY (the reasoning) and any non-obvious context (exact paths, ports, IDs, constraints) that a future resume would need."

function buildDescription(detail: "concise" | "detailed"): string {
	const level = detail === "detailed" ? DETAILED_GUIDANCE : CONCISE_GUIDANCE
	return `Record the RELEVANT events of this session into a persistent markdown "continuity artifact". This replaces re-reading the whole transcript: a future session about this task will read ONLY this artifact to re-anchor, so it must be self-contained.

The tool APPENDS the given entries to the artifact (one small write, no cost). It never rewrites: if you correct something, ADD a new line that states the correction — do not fix an earlier line. The tool adds the [time] prefix; you only write the event text.

WRITE when (a future you, or the user, would need it to resume without the transcript):
- Decisions and their reasons (what was chosen and why, and what was rejected).
- Constraints or rules the user imposes (e.g. "never use sed", "use TypeScript strict", "keep it under X").
- Key results: bugs found, root causes, fixes, and concrete numbers (ports, IDs, paths, versions).
- Changes of direction or scope.
- Non-trivial task state (what is done, what remains).

DO NOT WRITE:
- Greetings, pleasantries, empty confirmations ("ok", "done", "ready").
- Repetitions of what is already recorded.
- Mechanical, routine tool steps (plain reads, file listings).
${level}

FORMAT: one entry per event, a single line, no [time] prefix (the tool adds it), no markdown headings. For corrections, add a new line prefixed with "Correction: ".`
}

export interface BuildSummaryToolOptions {
	/** Level of detail for entries (Settings → Dynamic Summary). Default: concise. */
	detail?: "concise" | "detailed"
}

/**
 * Creates the build_summary tool definition, injecting the configured detail
 * level into the description so the model calibrates entry length to the
 * user's preference without a separate prompt edit.
 */
export function createBuildSummaryTool(options: BuildSummaryToolOptions = {}): OpenAI.Chat.ChatCompletionTool {
	const { detail = "concise" } = options
	return {
		type: "function",
		function: {
			name: "build_summary",
			description: buildDescription(detail),
			strict: true,
			parameters: {
				type: "object",
				properties: {
					entries: {
						type: "array",
						items: { type: "string" },
						description:
							"Relevant events that occurred since the last call. One self-contained line each, no [time] prefix (the tool adds it).",
					},
					name: {
						type: ["string", "null"],
						description:
							"Slug for the artifact filename (only used on the FIRST call of the session). If null, it is derived from the task title.",
					},
				},
				required: ["entries", "name"],
				additionalProperties: false,
			},
		},
	} satisfies OpenAI.Chat.ChatCompletionTool
}

// Backward-compatible default export (concise).
export default createBuildSummaryTool()
