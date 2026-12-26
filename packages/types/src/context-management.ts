/**
 * Context Management Types
 *
 * This module provides type definitions for context management events.
 * These events are used to handle different strategies for managing conversation context
 * when approaching token limits.
 *
 * Event Types:
 * - `condense_context`: Context was condensed using AI summarization
 * - `condense_context_error`: An error occurred during context condensation
 * - `sliding_window_truncation`: Context was truncated using sliding window strategy
 */

/**
 * Array of all context management event types.
 * Used for runtime type checking.
 */
export const CONTEXT_MANAGEMENT_EVENTS = [
	"condense_context",
	"condense_context_error",
	"sliding_window_truncation",
] as const

/**
 * Union type representing all possible context management event types.
 */
export type ContextManagementEvent = (typeof CONTEXT_MANAGEMENT_EVENTS)[number]

/**
 * Type guard function to check if a value is a valid context management event.
 */
export function isContextManagementEvent(value: unknown): value is ContextManagementEvent {
	return typeof value === "string" && (CONTEXT_MANAGEMENT_EVENTS as readonly string[]).includes(value)
}

/**
 * C15.01 (2026-10-22): Context Breakdown types
 *
 * These types power the context breakdown popover — a read-only visualization
 * of what is consuming the context window, split by category.
 */

/**
 * Categories that make up the context window consumption.
 * - `system_prompt`: the full system prompt (built once per task)
 * - `user_messages`: user text / image messages (role: "user", non-tool_result blocks)
 * - `assistant_messages`: assistant text messages (role: "assistant")
 * - `tool_results`: tool_result content blocks embedded in user messages
 */
export type ContextCategory = "system_prompt" | "user_messages" | "assistant_messages" | "tool_results"

/**
 * A single category's contribution to the context.
 */
export interface ContextBreakdownItem {
	category: ContextCategory
	/** Estimated tokens (charCount / 4 heuristic) */
	tokens: number
	/** Percentage of total context (0–100, 1 decimal) */
	percent: number
	/** Number of messages/blocks in this category */
	messageCount: number
}

/**
 * Full context breakdown for the active task.
 * Computed on-demand (not persisted) when the user opens the popover.
 */
export interface ContextBreakdown {
	/** Sum of tokens across all categories (estimate) */
	totalTokens: number
	/** Context window size of the current model (for reference) */
	contextWindow: number
	/** Items sorted by tokens descending */
	items: ContextBreakdownItem[]
	/** Timestamp of the calculation (ms) */
	ts: number
}

/** C38.06 (2026-12-25): what the user can usefully do by hand with the current conversation. */
export interface ContextActions {
	canTruncate: boolean
	canCondense: boolean
}

/** With this share of the context window in use, or less, truncating or condensing by hand is not offered. */
export const MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS = 0.1
