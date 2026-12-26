import crypto from "crypto"

import type { ApiMessage } from "../task-persistence/apiMessages"

/** The request of the user is repeated in the marker, up to this many characters. */
const MAX_REQUEST_CHARS = 8_000

export type TruncateHistoryResult = {
	messages: ApiMessage[]
	truncationId: string
	messagesRemoved: number
	/** Messages that will be sent to the model, without the removed ones. */
	kept: ApiMessage[]
}

/** Positions of the messages the model currently receives (see getEffectiveApiHistory). */
export function visibleIndices(messages: ApiMessage[]): number[] {
	const lastSummary = messages.reduce((last, message, index) => (message.isSummary ? index : last), -1)
	const markers = new Set(messages.filter((m) => m.isTruncationMarker).map((m) => m.truncationId))
	return messages.flatMap((message, index) =>
		index >= lastSummary && !(message.truncationParent && markers.has(message.truncationParent)) ? [index] : [],
	)
}

const toolIds = (message: ApiMessage, type: "tool_use" | "tool_result"): string[] =>
	Array.isArray(message.content)
		? message.content.flatMap((block) =>
				block.type === "tool_use" && type === "tool_use"
					? [block.id]
					: block.type === "tool_result" && type === "tool_result"
						? [block.tool_use_id]
						: [],
			)
		: []

/** Providers reject a tool result without its call, and an assistant turn cut from its reasoning. */
function canStartAt(visible: ApiMessage[], start: number): boolean {
	if (visible[start - 1]?.type === "reasoning") return false
	const calls = new Set<string>()
	for (const message of visible.slice(start)) {
		if (toolIds(message, "tool_result").some((id) => !calls.has(id))) return false
		toolIds(message, "tool_use").forEach((id) => calls.add(id))
	}
	return true
}

/** Last thing the user asked for in these messages. Answers to the agent travel inside tool results. */
function lastUserRequest(messages: ApiMessage[]): string | undefined {
	for (const message of [...messages].reverse()) {
		if (message.role !== "user") continue
		const texts =
			typeof message.content === "string"
				? [message.content]
				: message.content.flatMap((block) => {
						if (block.type === "text") return [block.text]
						if (block.type !== "tool_result") return []
						if (typeof block.content === "string") return [block.content]
						return (block.content ?? []).flatMap((part) => (part.type === "text" ? [part.text] : []))
					})
		const requests = [...texts.join("\n").matchAll(/<user_message>\n?([\s\S]*?)\n?<\/user_message>/g)]
		const request = requests.at(-1)?.[1].trim()
		if (request) return request
	}
	return undefined
}

function markerText(removed: ApiMessage[], kept: ApiMessage[]): string {
	const notice =
		`<sysmsg type="context_truncated">\nThe context was full: ${removed.length} earlier messages were removed and ` +
		"only the most recent ones follow. Continue the work in progress. Do not guess what the removed part said: " +
		"read the files again if you need them.\n</sysmsg>"
	const request = lastUserRequest(kept) ? undefined : lastUserRequest(removed)
	if (!request) return notice
	const text = request.length > MAX_REQUEST_CHARS ? `${request.slice(0, MAX_REQUEST_CHARS)}\n[...]` : request
	return `${notice}\n\nLatest request of the user, from the removed part:\n<user_message>\n${text}\n</user_message>`
}

/**
 * C38.01 (2026-12-25): keeps the most recent messages and hides the rest, without calling the model.
 *
 * - The system prompt is not part of the history: it is built for every request and is never affected.
 * - Messages are measured by tokens, not counted: one tool result can weigh more than a hundred replies.
 * - Nothing is deleted: hidden messages point to a marker and come back if the user rewinds past it.
 *
 * @param tokens size of each message, in the order of `messages`
 * @param keepTokens size of the recent part to keep. The last exchange is always kept.
 */
export function truncateHistory(messages: ApiMessage[], tokens: number[], keepTokens: number): TruncateHistoryResult {
	const truncationId = crypto.randomUUID()
	const indices = visibleIndices(messages)
	const visible = indices.map((index) => messages[index])

	let target = visible.length
	let size = 0
	while (target > 0 && (target === visible.length || size + tokens[indices[target - 1]] <= keepTokens)) {
		size += tokens[indices[--target]]
	}

	// Nearest valid start: towards the end first, so that no more than requested is kept.
	let start = target
	while (start < visible.length && !canStartAt(visible, start)) start++
	if (start >= visible.length) {
		start = target
		while (start > 0 && !canStartAt(visible, start)) start--
	}

	const removed = visible.slice(0, start)
	const kept = visible.slice(start)
	// Replacing only an earlier marker would free nothing.
	if (removed.every((message) => message.isTruncationMarker)) {
		return { messages, truncationId, messagesRemoved: 0, kept: visible }
	}

	const boundary = indices[start]
	const marker: ApiMessage = {
		role: "user",
		content: markerText(removed, kept),
		ts: (messages[boundary].ts ?? Date.now()) - 1,
		isTruncationMarker: true,
		truncationId,
	}
	const hidden = new Set(indices.slice(0, start))
	const tagged = messages.map((message, index) =>
		hidden.has(index) ? { ...message, truncationParent: truncationId } : message,
	)
	return {
		messages: [...tagged.slice(0, boundary), marker, ...tagged.slice(boundary)],
		truncationId,
		messagesRemoved: removed.filter((message) => !message.isTruncationMarker).length,
		kept: [marker, ...kept],
	}
}
