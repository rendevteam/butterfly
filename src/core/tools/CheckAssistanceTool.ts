// C17.01 (2026-10-25): CheckAssistanceTool — poll the status/result of a parallel assistance task.
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { assistanceManager } from "../assistance/AssistanceManager"

interface CheckAssistanceParams {
	task_id: string
}

export class CheckAssistanceTool extends BaseTool<"check_assistance"> {
	readonly name = "check_assistance" as const

	async execute(params: CheckAssistanceParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { pushToolResult } = callbacks
		const { task_id } = params

		if (!task_id) {
			task.consecutiveMistakeCount++
			task.recordToolError("check_assistance")
			task.didToolFailInCurrentTurn = true
			pushToolResult(await task.sayAndCreateMissingParamError("check_assistance", "task_id"))
			return
		}

		const job = assistanceManager.getJob(task_id)
		if (!job) {
			pushToolResult(
				formatResponse.toolError(`No assistance task with id "${task_id}". It may belong to a previous session.`),
			)
			return
		}

		task.consecutiveMistakeCount = 0

		if (job.status === "pending") {
			pushToolResult(
				formatResponse.toolResult(
					`Assistance task_id=${job.jobId} is still running (profile "${job.profile}"). ` +
						`Continue working; the result will arrive as <sysmsg type="assistance_result">.`,
				),
			)
			return
		}

		if (job.status === "error") {
			pushToolResult(
				formatResponse.toolResult(
					`Assistance task_id=${job.jobId} FAILED: ${job.error}. Decide whether to perform the sub-task yourself or inform the user.`,
				),
			)
			return
		}

		// completed (or consumed) — surface the result now.
		pushToolResult(
			formatResponse.toolResult(`Assistance task_id=${job.jobId} result:\n\n${job.result ?? "(empty)"}`),
		)
	}
}

export const checkAssistanceTool = new CheckAssistanceTool()
