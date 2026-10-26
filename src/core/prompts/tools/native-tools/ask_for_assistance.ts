// C17.01 (2026-10-25): ask_for_assistance native tool — delegate a self-contained side-quest
// to a secondary OpenAI-compatible model that runs IN PARALLEL. Fire-and-forget: returns
// immediately with {status:"accepted", task_id}; the result is delivered later as a
// <sysmsg type="assistance_result"> on a subsequent turn.
// C17.03 (2026-10-25): the tool is now built by a factory so the configured default profile
// name and the list of available profiles can be injected into the `profile` parameter
// description. This removes the need for the model to guess a profile name (the previous
// failure mode: the model invented profile "default" which does not exist).
import type OpenAI from "openai"

const ASK_FOR_ASSISTANCE_DESCRIPTION = `Delegate a self-contained, low-complexity task to a secondary model that runs IN PARALLEL with your current work, using its OWN tools (read, search, write, run commands).

This tool does NOT block. It returns immediately with { status:"accepted", task_id } and keeps you working. When the secondary model finishes, its result is delivered to you later as a <sysmsg type="assistance_result" task_id="..."> message that you will see on a subsequent turn. The payload is a one-line-per-action summary of what the secondary actually did (plus any errors and a short result) — read it to decide whether you need to follow up (e.g. re-read a file it edited).

Use it to offload side-quests while you keep working on the main task — e.g. "refactor these 3 small files", "search for all usages of X and summarize", "run the test suite and report failures". Do NOT delegate a task that depends on state you are actively mutating at the same time.

Its write and command actions are gated by the user's assistance auto-approval setting; if not auto-approved, the user is asked (you do not need to handle this).

The 'task' should be self-contained. The secondary runs in the same workspace, so it can read files itself; still include key context in 'context' to keep it focused.

Prefer delegating when the sub-task is independent of your ongoing edits. The result arrives asynchronously — do NOT wait for it. After calling this tool, immediately call attempt_completion to tell the user the task has been delegated. If you need the result before the user sends another message, call check_assistance(task_id).`

const TASK_PARAMETER_DESCRIPTION = `The self-contained task for the secondary model. It runs in the same workspace and has its own tools, so it can read files itself — but make the task unambiguous about what to do and what to return.`

const CONTEXT_PARAMETER_DESCRIPTION = `Optional extra context to append to the task: file contents, code snippets, or prior output the secondary model needs. Keep it minimal to control tokens.`

const MODEL_PARAMETER_DESCRIPTION = `Optional model override within the selected profile (e.g. a smaller model). If omitted, the profile's default model is used.`

/**
 * Builds a profile parameter description tailored to the current configuration.
 *
 * Key design point (C17.03): we do NOT ask the model to guess a profile name. The
 * configured default profile is injected explicitly, and the list of available profiles
 * is provided as an override option. The model is instructed to simply OMIT `profile`
 * (or pass null) to use the configured default — which is the overwhelmingly common case.
 */
function buildProfileParameterDescription(defaultProfile: string | undefined, availableProfiles: string[]): string {
	if (defaultProfile) {
		const available = availableProfiles.length > 0 ? ` Available provider profiles: ${availableProfiles.join(", ")}.` : ""
		return (
			`Optional provider profile name for the secondary model. ` +
			`The configured default profile is "${defaultProfile}" — to use it, omit this parameter (or pass null). ` +
			`Only pass a different profile name to override the default.${available}`
		)
	}
	const available = availableProfiles.length > 0 ? ` Available provider profiles: ${availableProfiles.join(", ")}.` : ""
	return (
		`Provider profile name for the secondary model. No default profile is configured, so this parameter is REQUIRED — ` +
		`pass one of the available provider profile names.${available}`
	)
}

export interface AskForAssistanceToolOptions {
	/** The configured default assistance profile name (Settings → Assistance). May be undefined. */
	defaultProfile?: string
	/** All available provider profile names, so the model can override. */
	availableProfiles?: string[]
}

/**
 * Creates the ask_for_assistance tool definition, injecting the current assistance
 * configuration (default profile + available profiles) into the `profile` parameter
 * description so the model never has to guess a profile name.
 *
 * @param options - Assistance configuration to embed in the tool description.
 * @returns The OpenAI function tool definition.
 */
export function createAskForAssistanceTool(options: AskForAssistanceToolOptions = {}): OpenAI.Chat.ChatCompletionTool {
	const { defaultProfile, availableProfiles = [] } = options

	return {
		type: "function",
		function: {
			name: "ask_for_assistance",
			description: ASK_FOR_ASSISTANCE_DESCRIPTION,
			strict: true,
			parameters: {
				type: "object",
				properties: {
					task: {
						type: "string",
						description: TASK_PARAMETER_DESCRIPTION,
					},
					context: {
						type: ["string", "null"],
						description: CONTEXT_PARAMETER_DESCRIPTION,
					},
					profile: {
						type: ["string", "null"],
						description: buildProfileParameterDescription(defaultProfile, availableProfiles),
					},
					model: {
						type: ["string", "null"],
						description: MODEL_PARAMETER_DESCRIPTION,
					},
				},
				required: ["task", "context", "profile", "model"],
				additionalProperties: false,
			},
		},
	} satisfies OpenAI.Chat.ChatCompletionTool
}

// Backward-compatible default export (no injected config). Kept so any existing
// static import site keeps working; build-tools.ts uses the factory.
const askForAssistance = createAskForAssistanceTool()
export default askForAssistance
