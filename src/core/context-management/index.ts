import { Anthropic } from "@anthropic-ai/sdk"
import { ApiHandler, ApiHandlerCreateMessageMetadata } from "../../api"
import {
	MAX_CONDENSE_THRESHOLD,
	MIN_CONDENSE_THRESHOLD,
	getMessagesSinceLastSummary,
	summarizeConversation,
	SummarizeResponse,
} from "../condense"
import { ApiMessage } from "../task-persistence/apiMessages"
import { ANTHROPIC_DEFAULT_MAX_TOKENS, smartKeepPercent, type ContextActions, type ContextStrategy } from "@ren-code/types"
import { RooIgnoreController } from "../ignore/RooIgnoreController"
import { truncateHistory, visibleIndices } from "./truncateHistory"

/**
 * Context Management
 *
 * This module provides Context Management for conversations, combining:
 * - Intelligent condensation of prior messages when approaching configured thresholds
 * - Sliding window truncation as a fallback when necessary
 *
 * Behavior and exports are preserved exactly from the previous sliding-window implementation.
 */

/**
 * Default percentage of the context window to use as a buffer when deciding when to truncate.
 * Used by Context Management to determine when to trigger condensation or (fallback) sliding window truncation.
 */
export const TOKEN_BUFFER_PERCENTAGE = 0.1

/**
 * C38.02: limits of the automatic truncation in smart mode. They come from measurements (see
 * ciclo38/c38.02 in the documentation), not from taste:
 *
 * - A local server reads again everything that is kept, because the beginning changed. Truncating often
 *   is what costs time, so each cut leaves at most half of the point that triggered it.
 * - What helps is the amount of recent tokens, not the percentage: the last 128K covered 95% of the
 *   times that a long session went back to a file. Keeping more in huge windows is mostly waiting.
 */
const SMART_MAX_REFILL = 0.5
const SMART_MAX_KEPT_TOKENS = 128_000
/** In fixed mode the user decides: only enough margin not to run again at once. */
const FIXED_MAX_REFILL = 0.9

/**
 * Space for the answer when the model does not declare it. C38.02: at most 20% of the window, as for the
 * models that do; 8192 tokens were half of a 16K window, which then was always full.
 */
function getReservedTokens(maxTokens: number | null | undefined, contextWindow: number): number {
	// vscode-lm reports maxTokens: -1 (unlimited); a negative reserve must not distort the window math.
	return maxTokens && maxTokens > 0 ? maxTokens : Math.min(ANTHROPIC_DEFAULT_MAX_TOKENS, contextWindow * 0.2)
}

/**
 * Counts tokens for user content using the provider's token counting implementation.
 *
 * @param {Array<Anthropic.Messages.ContentBlockParam>} content - The content to count tokens for
 * @param {ApiHandler} apiHandler - The API handler to use for token counting
 * @returns {Promise<number>} A promise resolving to the token count
 */
export async function estimateTokenCount(
	content: Array<Anthropic.Messages.ContentBlockParam>,
	apiHandler: ApiHandler,
): Promise<number> {
	if (!content || content.length === 0) return 0
	return apiHandler.countTokens(content)
}

/**
 * Computes the percentage of the context budget consumed by the prior context.
 *
 * Default: divide by the full context window. Opt-in (vscode-lm) divides by available input
 * (window minus reserved output); an unknown/unlimited reserve (maxTokens -1) falls back to the
 * full window. Shared by `willManageContext` and `manageContext` so the two stay in lockstep.
 */
function computeContextPercent({
	prevContextTokens,
	contextWindow,
	maxTokens,
	useAvailableInputForContextPercent,
}: {
	prevContextTokens: number
	contextWindow: number
	maxTokens?: number | null
	useAvailableInputForContextPercent?: boolean
}): number {
	if (!useAvailableInputForContextPercent) {
		return (100 * prevContextTokens) / contextWindow
	}
	const reservedForOutput = maxTokens && maxTokens > 0 ? maxTokens : 0
	const availableInputTokens = contextWindow - reservedForOutput
	return availableInputTokens > 0 ? (100 * prevContextTokens) / availableInputTokens : 100
}

/**
 * Options for checking if context management will likely run.
 * A subset of ContextManagementOptions with only the fields needed for threshold calculation.
 */
export type WillManageContextOptions = {
	totalTokens: number
	contextWindow: number
	maxTokens?: number | null
	autoCondenseContext: boolean
	autoCondenseContextPercent: number
	profileThresholds: Record<string, number>
	currentProfileId: string
	lastMessageTokens: number
	/**
	 * Opt-in (vscode-lm): measure the condense percentage against available input space
	 * (contextWindow - reserved output) instead of the full window. Others leave it undefined.
	 */
	useAvailableInputForContextPercent?: boolean
}

/**
 * Checks whether context management (condensation or truncation) will likely run based on current token usage.
 *
 * This is useful for showing UI indicators before `manageContext` is actually called,
 * without duplicating the threshold calculation logic.
 *
 * @param {WillManageContextOptions} options - The options for threshold calculation
 * @returns {boolean} True if context management will likely run, false otherwise
 */
export function willManageContext({
	totalTokens,
	contextWindow,
	maxTokens,
	autoCondenseContext,
	autoCondenseContextPercent,
	profileThresholds,
	currentProfileId,
	lastMessageTokens,
	useAvailableInputForContextPercent,
}: WillManageContextOptions): boolean {
	if (!autoCondenseContext) {
		// When auto-condense is disabled, only truncation can occur
		const reservedTokens = getReservedTokens(maxTokens, contextWindow)
		const prevContextTokens = totalTokens + lastMessageTokens
		const allowedTokens = contextWindow * (1 - TOKEN_BUFFER_PERCENTAGE) - reservedTokens
		return prevContextTokens > allowedTokens
	}

	const reservedTokens = getReservedTokens(maxTokens, contextWindow)
	const prevContextTokens = totalTokens + lastMessageTokens
	const allowedTokens = contextWindow * (1 - TOKEN_BUFFER_PERCENTAGE) - reservedTokens

	// Determine the effective threshold to use
	let effectiveThreshold = autoCondenseContextPercent
	const profileThreshold = profileThresholds[currentProfileId]
	if (profileThreshold !== undefined) {
		if (profileThreshold === -1) {
			effectiveThreshold = autoCondenseContextPercent
		} else if (profileThreshold >= MIN_CONDENSE_THRESHOLD && profileThreshold <= MAX_CONDENSE_THRESHOLD) {
			effectiveThreshold = profileThreshold
		}
		// Invalid values fall back to global setting (effectiveThreshold already set)
	}

	const contextPercent = computeContextPercent({
		prevContextTokens,
		contextWindow,
		maxTokens,
		useAvailableInputForContextPercent,
	})
	return contextPercent >= effectiveThreshold || prevContextTokens > allowedTokens
}

/**
 * Context Management: Conditionally manages the conversation context when approaching limits.
 *
 * Attempts intelligent condensation of prior messages when thresholds are reached.
 * Falls back to sliding window truncation if condensation is unavailable or fails.
 *
 * @param {ContextManagementOptions} options - The options for truncation/condensation
 * @returns {Promise<ApiMessage[]>} The original, condensed, or truncated conversation messages.
 */

export type ContextManagementOptions = {
	messages: ApiMessage[]
	totalTokens: number
	contextWindow: number
	maxTokens?: number | null
	apiHandler: ApiHandler
	autoCondenseContext: boolean
	autoCondenseContextPercent: number
	systemPrompt: string
	taskId: string
	customCondensingPrompt?: string
	profileThresholds: Record<string, number>
	currentProfileId: string
	/** Optional metadata to pass through to the condensing API call (tools, taskId, etc.) */
	metadata?: ApiHandlerCreateMessageMetadata
	/** Optional environment details string to include in the condensed summary */
	environmentDetails?: string
	/** Optional array of file paths read by Roo during the task (will be folded via tree-sitter) */
	filesReadByRoo?: string[]
	/** Optional current working directory for resolving file paths (required if filesReadByRoo is provided) */
	cwd?: string
	/** Optional controller for file access validation */
	rooIgnoreController?: RooIgnoreController
	/**
	 * Opt-in (vscode-lm): measure the condense percentage against available input space
	 * (contextWindow - reserved output) instead of the full window. Others leave it undefined.
	 */
	useAvailableInputForContextPercent?: boolean
	/** C38.01: what to do when the threshold is reached. Truncation is also the fallback of condensing. */
	strategy?: ContextStrategy
	/** C38.01: fixed part of the conversation to keep, in % of its tokens. Without it, smartKeepPercent(). */
	truncateKeepPercent?: number
	/**
	 * C38.01: reduce the context even if it seems to fit. The server rejected the request: the real
	 * window is smaller than the configured one.
	 */
	force?: boolean
}

export type ContextManagementResult = SummarizeResponse & {
	prevContextTokens: number
	truncationId?: string
	messagesRemoved?: number
	newContextTokensAfterTruncation?: number
}

/**
 * Conditionally manages conversation context (condense and fallback truncation).
 *
 * @param {ContextManagementOptions} options - The options for truncation/condensation
 * @returns {Promise<ApiMessage[]>} The original, condensed, or truncated conversation messages.
 */
export async function manageContext({
	messages,
	totalTokens,
	contextWindow,
	maxTokens,
	apiHandler,
	autoCondenseContext,
	autoCondenseContextPercent,
	systemPrompt,
	taskId,
	customCondensingPrompt,
	profileThresholds,
	currentProfileId,
	metadata,
	environmentDetails,
	filesReadByRoo,
	cwd,
	rooIgnoreController,
	useAvailableInputForContextPercent,
	strategy = "condense",
	truncateKeepPercent,
	force = false,
}: ContextManagementOptions): Promise<ContextManagementResult> {
	let error: string | undefined
	let errorDetails: string | undefined
	let cost = 0
	// Calculate the maximum tokens reserved for response
	const reservedTokens = getReservedTokens(maxTokens, contextWindow)

	// Estimate tokens for the last message (which is always a user message)
	const lastMessage = messages[messages.length - 1]
	const lastMessageContent = lastMessage.content
	const lastMessageTokens = Array.isArray(lastMessageContent)
		? await estimateTokenCount(lastMessageContent, apiHandler)
		: await estimateTokenCount([{ type: "text", text: lastMessageContent as string }], apiHandler)

	// Calculate total effective tokens (totalTokens never includes the last message)
	const prevContextTokens = totalTokens + lastMessageTokens

	// Calculate available tokens for conversation history
	// Truncate if we're within TOKEN_BUFFER_PERCENTAGE of the context window
	const allowedTokens = contextWindow * (1 - TOKEN_BUFFER_PERCENTAGE) - reservedTokens

	// Determine the effective threshold to use
	let effectiveThreshold = autoCondenseContextPercent
	const profileThreshold = profileThresholds[currentProfileId]
	if (profileThreshold !== undefined) {
		if (profileThreshold === -1) {
			// Special case: -1 means inherit from global setting
			effectiveThreshold = autoCondenseContextPercent
		} else if (profileThreshold >= MIN_CONDENSE_THRESHOLD && profileThreshold <= MAX_CONDENSE_THRESHOLD) {
			// Valid custom threshold
			effectiveThreshold = profileThreshold
		} else {
			// Invalid threshold value, fall back to global setting
			console.warn(
				`Invalid profile threshold ${profileThreshold} for profile "${currentProfileId}". Using global default of ${autoCondenseContextPercent}%`,
			)
			effectiveThreshold = autoCondenseContextPercent
		}
	}
	// If no specific threshold is found for the profile, fall back to global setting

	const contextPercent = computeContextPercent({
		prevContextTokens,
		contextWindow,
		maxTokens,
		useAvailableInputForContextPercent,
	})
	const isFull = force || prevContextTokens > allowedTokens
	const reachedThreshold = autoCondenseContext && contextPercent >= effectiveThreshold

	if (!isFull && !reachedThreshold) {
		return { messages, summary: "", cost, prevContextTokens, error, errorDetails }
	}

	if (autoCondenseContext && strategy === "condense") {
		// Attempt to intelligently condense the context
		const result = await summarizeConversation({
			messages,
			apiHandler,
			systemPrompt,
			taskId,
			isAutomaticTrigger: true,
			customCondensingPrompt,
			metadata,
			environmentDetails,
			filesReadByRoo,
			cwd,
			rooIgnoreController,
		})
		if (!result.error) {
			return { ...result, prevContextTokens }
		}
		error = result.error
		errorDetails = result.errorDetails
		cost = result.cost
		// There is still room: keep the whole conversation and try again on the next request.
		if (!isFull) {
			return { messages, summary: "", cost, prevContextTokens, error, errorDetails }
		}
	}

	// The result must fall below the point that triggered this, or it would run again at once.
	const triggerTokens = autoCondenseContext
		? Math.min(allowedTokens, (contextWindow * effectiveThreshold) / 100)
		: allowedTokens
	const truncated = await truncateContext({
		messages,
		apiHandler,
		systemPrompt,
		metadata,
		prevContextTokens,
		// If the server says it is full, it is, whatever the configured window.
		keepPercent: truncateKeepPercent ?? smartKeepPercent(force ? 1 : prevContextTokens / contextWindow),
		maxContextTokens: force
			? undefined
			: truncateKeepPercent === undefined
				? Math.min(triggerTokens * SMART_MAX_REFILL, SMART_MAX_KEPT_TOKENS)
				: triggerTokens * FIXED_MAX_REFILL,
	})
	return { ...truncated, prevContextTokens, summary: "", cost, error, errorDetails }
}

/**
 * C38.01 (2026-12-25): keeps the system prompt (which is never part of the history) and the most
 * recent part of the conversation. It does not call the model, so it is immediate.
 */
export async function truncateContext({
	messages,
	apiHandler,
	systemPrompt,
	metadata,
	prevContextTokens,
	keepPercent,
	maxContextTokens,
}: {
	messages: ApiMessage[]
	apiHandler: ApiHandler
	systemPrompt: string
	metadata?: ApiHandlerCreateMessageMetadata
	/** Size reported by the server. Local counts only provide proportions: they differ between models. */
	prevContextTokens: number
	keepPercent: number
	maxContextTokens?: number
}): Promise<
	Pick<ContextManagementResult, "messages" | "truncationId" | "messagesRemoved" | "newContextTokensAfterTruncation"> & {
		freedTokens?: number
	}
> {
	const count = (content: ApiMessage["content"] | undefined) =>
		estimateTokenCount(
			typeof content === "string" ? [{ type: "text", text: content }] : (content ?? []),
			apiHandler,
		)
	const tokens: number[] = messages.map(() => 0)
	for (const index of visibleIndices(messages)) {
		tokens[index] = await count(messages[index].content)
	}

	const fixed = (await count(systemPrompt)) + (metadata?.tools?.length ? await count(JSON.stringify(metadata.tools)) : 0)
	const conversation = tokens.reduce((sum, value) => sum + value, 0)
	const total = fixed + conversation
	const scale = prevContextTokens > 0 && total > 0 ? prevContextTokens / total : 1

	let keepTokens = (conversation * keepPercent) / 100
	if (maxContextTokens !== undefined) {
		keepTokens = Math.min(keepTokens, Math.max(0, maxContextTokens / scale - fixed))
	}

	const result = truncateHistory(messages, tokens, keepTokens)
	if (result.messagesRemoved === 0) {
		return { messages }
	}

	const [marker, ...recent] = result.kept
	let kept = fixed
	for (const message of recent) {
		kept += await count(message.content)
	}
	// C38.05 (2026-12-25): in a short conversation the notice can weigh more than what it replaces.
	const freed = Math.round((total - kept) * scale) - (await count(marker.content))
	if (freed <= 0) {
		return { messages }
	}
	return {
		messages: result.messages,
		truncationId: result.truncationId,
		messagesRemoved: result.messagesRemoved,
		freedTokens: freed,
		newContextTokensAfterTruncation: Math.round(kept * scale) + (await count(marker.content)),
	}
}

/** A summary takes about this much: condensing less would not save anything. */
const MIN_TOKENS_TO_CONDENSE = 2_000
const IMAGE_TOKENS = 1_000

/**
 * C38.06 (2026-12-25): whether truncating or condensing by hand would do something now. The
 * minimum use of the window (MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS) is checked by the interface. It runs every time the
 * header of the task is shown, so it estimates by length: some providers count tokens over the network.
 */
export async function getContextActions(
	messages: ApiMessage[],
	keepPercent: number,
): Promise<ContextActions> {
	const countTokens: ApiHandler["countTokens"] = async (content) =>
		content.reduce(
			(sum, block) => sum + (block.type === "image" ? IMAGE_TOKENS : Math.ceil(JSON.stringify(block).length / 4)),
			0,
		)
	const apiHandler = { countTokens } as ApiHandler

	const { freedTokens = 0 } = await truncateContext({
		messages,
		apiHandler,
		systemPrompt: "",
		prevContextTokens: 0, // no scale: only the size of the conversation matters here
		keepPercent,
	})
	let conversation = 0
	for (const index of visibleIndices(messages)) {
		const { content } = messages[index]
		conversation += await countTokens(typeof content === "string" ? [{ type: "text", text: content }] : content)
	}
	const pending = getMessagesSinceLastSummary(messages)
	const justCondensed = pending.length <= 2 && pending.some((message) => message.isSummary)
	return {
		canTruncate: freedTokens > 0,
		canCondense: pending.length > 1 && !justCondensed && conversation >= MIN_TOKENS_TO_CONDENSE,
	}
}
