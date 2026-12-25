// C25.01 (2026-11-07): agent_evolve native tool — "Agent Evolution".
// The agent detects patterns during tasks and proposes improvements to the
// system prompt (entries with section, title, instruction, rationale). The
// user approves/rejects each entry via the `PromptEvolutionCard` in the chat,
// then manages entries from Settings → Prompt Evolution. Approved entries are
// injected into a "PROMPT EVOLUTION" section of the system prompt, capped by
// maxTokens with LRU rotation (see `sections/prompt-evolution.ts`).
//
// LECCIÓN C25.3 (post-mortem): el texto de `task.say()` DEBE ser JSON válido
// (no markdown). El webview lo parsea con `JSON.parse` dentro de un
// try/catch; si no fuera JSON, el parse fallaría y la fila mostraría el texto
// crudo (o, en la versión revertida, lanzaba un SyntaxError no capturado).
import type OpenAI from "openai"

export interface AgentEvolveEntry {
	section: string
	title: string
	instruction: string
	rationale: string
}

export interface AgentEvolveToolOptions {
	/** Whether the feature is enabled (default: false). */
	enabled?: boolean
}

/**
 * Creates the agent_evolve tool definition. The schema is `strict: true`
 * with `["string", "null"]` for optional fields (same convention as the
 * rest of the native tools). The `section` field accepts a free-form slug
 * of the target system prompt section (e.g. "OBJECTIVE", "RULES",
 * "TOOL_USE", "SKILLS", "MOTION", "MARKDOWN"). The model is expected to
 * propose one entry per call; the UI renders them individually.
 */
export function createAgentEvolveTool(options: AgentEvolveToolOptions = {}): OpenAI.Chat.ChatCompletionTool {
	return {
		type: "function",
		function: {
			name: "agent_evolve",
			description: `Propose a DURABLE improvement to the system prompt. Use it when you observe a pattern during a task that, if codified, would make the next turn faster or safer (a new rule, a clarification of an existing one, a missing capability description). DO NOT use it for one-off preferences or for things the existing system prompt already covers.
Each call proposes EXACTLY ONE entry with: section (the system prompt section the entry augments, e.g. "OBJECTIVE", "RULES", "TOOL_USE", "SKILLS"), title (one short phrase, no trailing period), instruction (the durable imperative form — what the agent should do, not why), rationale (the observed gap or rework this prevents, one clause). The user will see a card with these fields and can approve, reject, or edit. Approved entries are injected into the "PROMPT EVOLUTION" section of the system prompt for the rest of the session.

STOP CALLING IT when: (a) the existing prompt already covers the gap, (b) you are proposing a one-off preference, (c) you have already proposed three or more entries this session. Do not retry a rejected entry. Do not re-propose an entry you already sent.`,
			strict: true,
			parameters: {
				type: "object",
				properties: {
					section: {
						type: "string",
						description:
							"Slug of the system prompt section this entry augments. One of: OBJECTIVE, RULES, TOOL_USE, TOOL_USE_GUIDELINES, SKILLS, MARKDOWN, SYSTEM_INFO, CAPABILITIES, CONTEXT_BUDGET.",
					},
					title: {
						type: "string",
						description: "Short label for the entry. One phrase, no trailing period, ≤ 8 words.",
					},
					instruction: {
						type: "string",
						description: "The durable instruction in imperative form. What the agent should do (e.g. 'Prefer apply_diff over write_to_file for existing files.').",
					},
					rationale: {
						type: "string",
						description: "Why this entry exists — the observed gap or rework it prevents. One clause.",
					},
				},
				required: ["section", "title", "instruction", "rationale"],
				additionalProperties: false,
			},
		},
	} satisfies OpenAI.Chat.ChatCompletionTool
}

// Backward-compatible default export (feature off by default).
export default createAgentEvolveTool({ enabled: false })
