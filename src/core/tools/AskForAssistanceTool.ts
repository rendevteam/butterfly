// C17.01 (2026-10-25): AskForAssistanceTool — fire-and-forget delegation to a secondary model.
// C17.02 (2026-10-25): delegation now spawns a headless GhostTask that runs the SAME tool
// engine as the primary (parallel). The result is a mechanical one-line action summary,
// delivered to the primary as <sysmsg type="assistance_result"> via drainAssistance.
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { assistanceManager } from "../assistance/AssistanceManager"
import type { ClineProvider } from "../webview/ClineProvider"

interface AskForAssistanceParams {
	task: string
	context?: string | null
	profile?: string | null
	model?: string | null
}

export class AskForAssistanceTool extends BaseTool<"ask_for_assistance"> {
	readonly name = "ask_for_assistance" as const

	async execute(params: AskForAssistanceParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { pushToolResult, handleError } = callbacks
		const { task: taskPrompt, context, profile, model } = params

		// Validate the required task.
		if (!taskPrompt) {
			task.consecutiveMistakeCount++
			task.recordToolError("ask_for_assistance")
			task.didToolFailInCurrentTurn = true
			pushToolResult(await task.sayAndCreateMissingParamError("ask_for_assistance", "task"))
			return
		}

		const provider = task.providerRef.deref()
		if (!provider) {
			pushToolResult(formatResponse.toolError("Provider reference lost. Cannot resolve the assistance profile."))
			return
		}

		// C17.03 (2026-10-25): robust profile resolution, validated against the ACTUAL
		// list of provider profiles BEFORE we register a job or send "accepted". This makes
		// the tool fail-fast (no deceptive "working in the background" message) and
		// self-healing (a stale/guessed profile name falls back to the configured default).
		//
		// Priority:
		//   1. explicit `profile` param, if it names an existing profile
		//   2. the configured default profile (Settings → Assistance), if it exists
		//   3. actionable error listing the available profiles
		const state = await provider.getState()
		const assistance = state?.assistance
		const requested = profile?.trim() || undefined
		const defaultName = assistance?.defaultProfile?.trim() || undefined

		let availableNames: string[] = []
		try {
			const configs = await provider.providerSettingsManager.listConfig()
			availableNames = configs.map((c) => c.name)
		} catch {
			availableNames = []
		}

		let resolvedProfile: string | undefined
		let fellBackToDefault = false
		if (requested && availableNames.includes(requested)) {
			resolvedProfile = requested
		} else if (defaultName && availableNames.includes(defaultName)) {
			resolvedProfile = defaultName
			fellBackToDefault = Boolean(requested && requested !== defaultName)
		}

		if (!resolvedProfile) {
			task.consecutiveMistakeCount = 0
			const available = availableNames.length > 0 ? ` Available profiles: ${availableNames.join(", ")}.` : ""
			pushToolResult(
				formatResponse.toolError(
					`Could not resolve a valid assistance profile` +
						(requested ? `: "${requested}" was not found.` : ` (none configured or requested).`) +
						` Omit the 'profile' argument to use the configured default, or pass one of these profile names.${available}`,
				),
			)
			return
		}

		const autoApproveAll = assistance?.autoApproveAll ?? false
		const timeoutMs = assistance?.timeoutMs
		// C18.01 (2026-10-25): scope control for the secondary model
		const allowWrites = assistance?.allowWrites ?? true
		const allowCommands = assistance?.allowCommands ?? true
		// C18.06 (2026-10-25): hard cap on tool calls
		const maxActions = assistance?.maxActions

		try {
			// 1) Register a ghost job (synchronous, pending). This does NOT start any
			//    single-completion work — the GhostTask will fulfill it.
			const job = assistanceManager.registerGhostJob({
				primaryTaskId: task.taskId,
				task: taskPrompt,
				context: context ?? undefined,
				profile: resolvedProfile,
				model: model ?? undefined,
			})

			// 2) UI-only feedback (0 tokens): shows a "requesting" pill in the chat.
			void task.say(
				"assistance_request",
				JSON.stringify({ job_id: job.jobId, task: taskPrompt.slice(0, 120), profile: resolvedProfile }),
			)

			// 3) Spawn the headless ghost task (fire-and-forget). It runs in the background
			//    and, on completion, builds the action summary and completes the job.
			void provider
				.createGhostAssistanceTask({
					jobId: job.jobId,
					profile: resolvedProfile,
					model: model ?? undefined,
					task: taskPrompt,
					context: context ?? undefined,
					autoApproveAll,
					allowWrites,
					allowCommands,
					maxActions,
					timeoutMs,
					primaryTask: task,
				})
				.catch((error) => {
					const j = assistanceManager.getJob(job.jobId)
					if (j && j.status === "pending") {
						j.status = "error"
						j.error = (error as Error)?.message ?? "Failed to start assistance task."
						j.completedAt = Date.now()
					}
				})

			// Reset the mistake counter — a successful (accepted) delegation is not a mistake.
			task.consecutiveMistakeCount = 0

			// 4) Immediate, non-blocking tool result so the primary model can keep working.
			const fallbackNote = fellBackToDefault
				? ` Note: "${requested}" was not a valid profile, so the configured default profile was used.`
				: ""
			// C18.08 (2026-10-25): be explicit — the primary must call attempt_completion
			// immediately so the user is not left in a "loading" state. The result will arrive
			// on a subsequent turn as a <sysmsg>; do NOT call check_assistance or wait.
			pushToolResult(
				formatResponse.toolResult(
					`Assistance accepted. task_id=${job.jobId}. The secondary model ("${resolvedProfile}") is working in the background ` +
						`with its own tools. The result will arrive on a subsequent turn as ` +
						`<sysmsg type="assistance_result" task_id="${job.jobId}">. ` +
						`Do NOT wait for it. Do NOT call check_assistance now. ` +
						`Now call attempt_completion to inform the user that the task has been delegated and is running in the background.${fallbackNote}`,
				),
			)
		} catch (error) {
			await handleError("requesting assistance", error as Error)
		}
	}
}

export const askForAssistanceTool = new AskForAssistanceTool()
