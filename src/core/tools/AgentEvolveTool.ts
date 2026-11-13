// C25.01 (2026-11-07): agent_evolve — "Agent Evolution".
// The agent proposes DURABLE improvements to the system prompt (one entry
// per call: section, title, instruction, rationale). The entry is shown in
// a `PromptEvolutionCard` in the chat; the user approves, rejects, or edits
// it. Approved entries are persisted and injected into the "PROMPT EVOLUTION"
// section of the system prompt, capped by maxTokens with LRU rotation.
//
// LECCIÓN C25.3 (post-mortem): el texto de `task.say()` DEBE ser JSON válido
// (no markdown). El webview lo parsea con `JSON.parse` dentro de un
// try/catch; si no fuera JSON, el parse fallaría y la fila mostraría el texto
// crudo (o, en la versión revertida, lanzaba un SyntaxError no capturado).
//
// Feedback visual: la `PromptEvolutionCard` ES la interfaz (el usuario hace
// click en "Aprobar" / "Rechazar" dentro de la card). No se usa `askApproval`
// porque la tool no tarda >1s y no ejecuta una acción destructiva (solo
// propone); el cambio (inyección al system prompt) lo decide el usuario.
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { BaseTool, ToolCallbacks } from "./BaseTool"

interface AgentEvolveParams {
	section: string
	title: string
	instruction: string
	rationale: string
}

export class AgentEvolveTool extends BaseTool<"agent_evolve"> {
	readonly name = "agent_evolve" as const

	async execute(params: AgentEvolveParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { handleError, pushToolResult } = callbacks

		try {
			const section = (params.section ?? "").trim()
			const title = (params.title ?? "").trim()
			const instruction = (params.instruction ?? "").trim()
			const rationale = (params.rationale ?? "").trim()

			if (!section || !title || !instruction) {
				pushToolResult(
					formatResponse.toolError(
						"agent_evolve requires non-empty `section`, `title`, and `instruction`.",
					),
				)
				return
			}

			const taskId = task.taskId

			// C25.01: visual card in the chat (UI channel, 0 tokens).
			// LECCIÓN C25.3: el texto DEBE ser JSON válido (no markdown).
			await task
				.say(
					"agent_evolve",
					JSON.stringify({
						section,
						title,
						instruction,
						rationale,
						taskId,
					}),
				)
				.catch(() => {})

			pushToolResult(
				formatResponse.toolResult(
					`Evolution entry proposed: [${section}] ${title} — the user will approve, reject, or edit it in the chat.`,
				),
			)
		} catch (error) {
			await handleError("proposing prompt evolution", error as Error)
		}
	}
}

export const agentEvolveTool = new AgentEvolveTool()
