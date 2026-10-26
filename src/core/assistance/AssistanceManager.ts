// C17.01 (2026-10-25): AssistanceManager — parallel assistance core.
//
// Holds in-flight "assistance" jobs (delegated side-quests to a secondary
// OpenAI-compatible model). The primary model calls `ask_for_assistance`, which
// synchronously registers a job and fires the request in the background (fire-and-
// forget). When the secondary model responds, the job is marked "completed". A hook in
// Task.checkContextBudget drains completed jobs and injects them into the primary
// conversation as <sysmsg type="assistance_result"> so the primary model sees the
// result on its next turn — without ever having blocked on it.
//
// Design constraints (see ciclo17/c17.01-ask-for-assistance-plan.md):
// - request() is SYNCHRONOUS and must never await the secondary model.
// - The secondary model performs a SINGLE chat completion with NO tools.
// - The secondary model is resolved from a provider profile (the SAME "abanico de
//   modelos" selectable for the primary model), honoring an optional model override.
import { getModelId } from "@ren-code/types"
import type { ProviderSettings } from "@ren-code/types"

export type AssistanceStatus = "pending" | "completed" | "error" | "consumed"

export interface AssistanceJob {
	/** Own id (e.g. "as-001") — returned to the primary model in the tool_result. */
	jobId: string
	/** Task id of the primary Task that requested this assistance (target of injection). */
	primaryTaskId: string
	/** The self-contained task prompt sent to the secondary model. */
	task: string
	/** Optional extra context appended to the task. */
	context?: string
	/** Provider profile name used for the secondary model. */
	profile: string
	/** Resolved model id actually used. */
	model: string
	status: AssistanceStatus
	/** The secondary model's response (present when status === "completed"). */
	result?: string
	/** Error message (present when status === "error"). */
	error?: string
	createdAt: number
	completedAt?: number
}

interface ResolvedEndpoint {
	baseUrl: string
	apiKey?: string
	model: string
}

/**
 * Providers that expose an OpenAI-compatible /v1/chat/completions endpoint and can
 * therefore be used as a secondary assistance model. Providers not listed here (e.g.
 * Anthropic-native, Gemini, Vertex, Bedrock, Ollama in its native format) are rejected
 * with an actionable error rather than a guessed endpoint.
 */
const OPENAI_COMPATIBLE_PROVIDERS: Record<string, (s: ProviderSettings) => ResolvedEndpoint | undefined> = {
	openai: (s) => ({
		baseUrl: s.openAiBaseUrl || "https://api.openai.com/v1",
		apiKey: s.openAiApiKey,
		model: s.openAiModelId || s.apiModelId || "",
	}),
	"openai-native": (s) => ({
		baseUrl: s.openAiNativeBaseUrl || "https://api.openai.com/v1",
		apiKey: s.openAiNativeApiKey,
		model: s.apiModelId || "",
	}),
	ollama: (s) => ({
		baseUrl: (s.ollamaBaseUrl || "http://localhost:11434") + "/v1",
		apiKey: s.ollamaApiKey || "ollama",
		model: s.ollamaModelId || "",
	}),
	lmstudio: (s) => ({
		baseUrl: (s.lmStudioBaseUrl || "http://localhost:1234") + "/v1",
		apiKey: "lm-studio",
		model: s.lmStudioModelId || "",
	}),
	litellm: (s) => ({
		baseUrl: s.litellmBaseUrl || "",
		apiKey: s.litellmApiKey,
		model: s.litellmModelId || s.apiModelId || "",
	}),
	openrouter: (s) => ({
		baseUrl: s.openRouterBaseUrl || "https://openrouter.ai/api/v1",
		apiKey: s.openRouterApiKey,
		model: s.openRouterModelId || s.apiModelId || "",
	}),
	requesty: (s) => ({
		baseUrl: s.requestyBaseUrl || "https://router.requesty.ai/v1",
		apiKey: s.requestyApiKey,
		model: s.requestyModelId || s.apiModelId || "",
	}),
	deepseek: (s) => ({
		baseUrl: s.deepSeekBaseUrl || "https://api.deepseek.com/v1",
		apiKey: s.deepSeekApiKey,
		model: s.apiModelId || "",
	}),
	poe: (s) => ({
		baseUrl: s.poeBaseUrl || "https://api.poe.com/v1",
		apiKey: s.poeApiKey,
		model: s.apiModelId || "",
	}),
	moonshot: (s) => ({
		baseUrl: "https://api.moonshot.ai/v1",
		apiKey: s.moonshotApiKey,
		model: s.apiModelId || "",
	}),
	mistral: (s) => ({
		baseUrl: s.mistralCodestralUrl || "https://api.mistral.ai/v1",
		apiKey: s.mistralApiKey,
		model: s.apiModelId || "",
	}),
	fireworks: (s) => ({
		baseUrl: "https://api.fireworks.ai/inference/v1",
		apiKey: s.fireworksApiKey,
		model: s.apiModelId || "",
	}),
	baseten: (s) => ({
		baseUrl: "https://api.baseten.co/v1",
		apiKey: s.basetenApiKey,
		model: s.apiModelId || "",
	}),
	"vercel-ai-gateway": (s) => ({
		baseUrl: "https://ai-gateway.vercel.sh/v1",
		apiKey: s.vercelAiGatewayApiKey,
		model: s.vercelAiGatewayModelId || s.apiModelId || "",
	}),
}

export interface AssistanceRequestInput {
	task: string
	context?: string
	profile: string
	model?: string
	primaryTaskId: string
	timeoutMs?: number
	abortSignal?: AbortSignal
	/** Resolved from the named profile (injected to keep the manager testable). */
	resolveProfile: (name: string) => Promise<ProviderSettings & { name: string }>
	/** Post a single chat completion to an OpenAI-compatible endpoint (injected for tests). */
	callSecondary?: (endpoint: ResolvedEndpoint, system: string, user: string, timeoutMs: number, abortSignal?: AbortSignal) => Promise<string>
}

const DEFAULT_TIMEOUT_MS = 120_000
const ASSISTANCE_SYSTEM_PROMPT =
	"You are a focused sub-assistant. You receive exactly one self-contained task. You have NO tools and NO other context. Answer the task directly and concisely, in the same language as the task. Return only the result — no preamble, no commentary."

/**
 * Singleton manager for parallel assistance jobs.
 */
class AssistanceManager {
	private jobs = new Map<string, AssistanceJob>()
	private counter = 0
	private pending = 0 // in-flight count (for maxConcurrent gating)

	/**
	 * C17.02 (2026-10-25): Register a job that will be fulfilled by a headless GhostTask
	 * (run via ClineProvider.createGhostAssistanceTask), NOT by the single-completion path.
	 * SYNCHRONOUS: creates a pending job but does NOT start any background work. The ghost
	 * is responsible for completing/erroring this job (see ClineProvider.finalizeGhostJob).
	 */
	registerGhostJob(opts: {
		primaryTaskId: string
		task: string
		context?: string
		profile: string
		model?: string
	}): AssistanceJob {
		this.counter += 1
		const jobId = `as-${String(this.counter).padStart(3, "0")}`
		const job: AssistanceJob = {
			jobId,
			primaryTaskId: opts.primaryTaskId,
			task: opts.task,
			context: opts.context,
			profile: opts.profile,
			model: opts.model ?? "(profile default)",
			status: "pending",
			createdAt: Date.now(),
		}
		this.jobs.set(jobId, job)
		return job
	}

	/**
	 * Register a new assistance job and start it in the background.
	 * SYNCHRONOUS: returns immediately with the (pending) job. Does NOT await the result.
	 */
	request(input: AssistanceRequestInput): AssistanceJob {
		this.counter += 1
		const jobId = `as-${String(this.counter).padStart(3, "0")}`
		const job: AssistanceJob = {
			jobId,
			primaryTaskId: input.primaryTaskId,
			task: input.task,
			context: input.context,
			profile: input.profile,
			model: input.model ?? "(profile default)",
			status: "pending",
			createdAt: Date.now(),
		}
		this.jobs.set(jobId, job)
		// Fire-and-forget. Errors are captured onto the job, never thrown to the caller.
		void this.run(jobId, input).catch((err) => {
			const j = this.jobs.get(jobId)
			if (j && j.status === "pending") {
				j.status = "error"
				j.error = err instanceof Error ? err.message : String(err)
				j.completedAt = Date.now()
			}
		})
		return job
	}

	private async run(jobId: string, input: AssistanceRequestInput): Promise<void> {
		const job = this.jobs.get(jobId)
		if (!job) return
		this.pending += 1
		try {
			// 1. Resolve the named profile -> endpoint + model.
			const profileSettings = await input.resolveProfile(input.profile)
			const provider = profileSettings.apiProvider
			if (!provider) {
				throw new Error(`Profile "${input.profile}" has no provider configured.`)
			}
			const resolver = OPENAI_COMPATIBLE_PROVIDERS[provider]
			if (!resolver) {
				throw new Error(
					`Profile "${input.profile}" uses provider "${provider}", which is not OpenAI-compatible. ` +
						`Choose a profile using an OpenAI-compatible provider (e.g. openai, ollama, litellm, deepseek).`,
				)
			}
			const endpoint = resolver(profileSettings)
			if (!endpoint) {
				throw new Error(`Profile "${input.profile}" is missing a base URL for provider "${provider}".`)
			}
			// Honor the model override; fall back to the profile's default model.
			const model = input.model ?? endpoint.model
			if (!model) {
				throw new Error(`Profile "${input.profile}" has no model configured and no model override was provided.`)
			}
			job.model = model

			// 2. Build the user message (task + optional context).
			const userMessage = input.context
				? `Task:\n${input.task}\n\nContext:\n${input.context}`
				: input.task

			// 3. Call the secondary model (single chat completion, no tools).
			const text = await (input.callSecondary ?? callOpenAiCompatible)(
				{ ...endpoint, model },
				ASSISTANCE_SYSTEM_PROMPT,
				userMessage,
				input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
				input.abortSignal,
			)

			const finished = this.jobs.get(jobId)
			if (!finished) return
			finished.status = "completed"
			finished.result = text.trim()
			finished.completedAt = Date.now()
		} catch (error) {
			const failed = this.jobs.get(jobId)
			if (failed && failed.status === "pending") {
				failed.status = "error"
				failed.error = error instanceof Error ? error.message : String(error)
				failed.completedAt = Date.now()
			}
		} finally {
			this.pending -= 1
		}
	}

	/**
	 * Return (and mark "consumed") all completed jobs for a given primary task.
	 * Called from Task.checkContextBudget before getEffectiveApiHistory so the injected
	 * <sysmsg> is included in the next API request. Each job is delivered exactly once.
	 */
	drainCompleted(primaryTaskId: string): AssistanceJob[] {
		const out: AssistanceJob[] = []
		for (const job of this.jobs.values()) {
			if (job.primaryTaskId === primaryTaskId && job.status === "completed") {
				job.status = "consumed"
				out.push(job)
			}
		}
		return out
	}

	/**
	 * Return the status/result of a specific job (used by check_assistance). Does NOT
	 * mark it "consumed" — the sysmsg can still arrive via drainCompleted.
	 */
	getJob(jobId: string): AssistanceJob | undefined {
		return this.jobs.get(jobId)
	}

	/**
	 * Abort all in-flight jobs for a primary task (called when the task aborts).
	 */
	abortAll(primaryTaskId: string): void {
		for (const job of this.jobs.values()) {
			if (job.primaryTaskId === primaryTaskId && job.status === "pending") {
				job.status = "error"
				job.error = "Task aborted"
				job.completedAt = Date.now()
			}
		}
	}

	get inFlight(): number {
		return this.pending
	}
}

/**
 * Default transport: POST {baseUrl}/chat/completions to an OpenAI-compatible endpoint.
 * Uses global fetch (available in the extension host). No tools are sent.
 */
async function callOpenAiCompatible(
	endpoint: ResolvedEndpoint,
	system: string,
	user: string,
	timeoutMs: number,
	abortSignal?: AbortSignal,
): Promise<string> {
	const url = `${endpoint.baseUrl.replace(/\/$/, "")}/chat/completions`
	const headers: Record<string, string> = { "Content-Type": "application/json" }
	if (endpoint.apiKey) {
		headers["Authorization"] = `Bearer ${endpoint.apiKey}`
	}

	const controller = new AbortController()
	const onAbort = () => controller.abort()
	if (abortSignal) {
		if (abortSignal.aborted) controller.abort()
		else abortSignal.addEventListener("abort", onAbort, { once: true })
	}
	const timeout = setTimeout(() => controller.abort(), timeoutMs)

	try {
		const res = await fetch(url, {
			method: "POST",
			headers,
			signal: controller.signal,
			body: JSON.stringify({
				model: endpoint.model,
				messages: [
					{ role: "system", content: system },
					{ role: "user", content: user },
				],
				temperature: 0.2,
			}),
		})

		if (!res.ok) {
			const body = await res.text().catch(() => "")
			throw new Error(`Assistance model returned HTTP ${res.status}${body ? `: ${body.slice(0, 300)}` : ""}`)
		}

		const data: any = await res.json()
		const content = data?.choices?.[0]?.message?.content
		if (typeof content !== "string") {
			throw new Error("Assistance model returned an empty or malformed response.")
		}
		return content
	} catch (error) {
		if (error instanceof Error && error.name === "AbortError") {
			throw new Error(`Assistance request timed out after ${Math.round(timeoutMs / 1000)}s.`)
		}
		throw error
	} finally {
		clearTimeout(timeout)
		if (abortSignal) abortSignal.removeEventListener("abort", onAbort)
	}
}

export const assistanceManager = new AssistanceManager()

// Re-export for consumers/tests.
export { getModelId }
