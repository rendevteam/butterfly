import type { ApiMessage } from "../../task-persistence/apiMessages"
import { cleanupAfterTruncation, getEffectiveApiHistory } from "../../condense"
import { getContextActions, manageContext, truncateContext } from "../index"
import { truncateHistory } from "../truncateHistory"

type Block = { type: string; id?: string; tool_use_id?: string; text?: string; content?: unknown }

/** One step of the agent: a tool call and its result. */
const step = (n: number, result = `result ${n}`): ApiMessage[] => [
	{ role: "assistant", ts: n * 10, content: [{ type: "tool_use", id: `t${n}`, name: "read_file", input: {} }] },
	{ role: "user", ts: n * 10 + 1, content: [{ type: "tool_result", tool_use_id: `t${n}`, content: result }] },
]
const steps = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => step(from + i)).flat()
const request = (text: string, ts = 1): ApiMessage => ({
	role: "user",
	ts,
	content: [{ type: "text", text: `<user_message>\n${text}\n</user_message>` }],
})
const blocks = (history: ApiMessage[]) =>
	history.flatMap((message) => (Array.isArray(message.content) ? (message.content as Block[]) : []))
const orphans = (history: ApiMessage[]) => {
	const calls = new Set(blocks(history).flatMap((block) => (block.type === "tool_use" ? [block.id] : [])))
	return blocks(history).filter((block) => block.type === "tool_result" && !calls.has(block.tool_use_id))
}
const one = (messages: ApiMessage[]) => messages.map(() => 1)

describe("truncateHistory", () => {
	it("keeps the most recent messages, after a notice from the user role", () => {
		const messages = [request("task"), ...steps(1, 10)]
		const result = truncateHistory(messages, one(messages), 6)
		const sent = getEffectiveApiHistory(result.messages)
		expect(sent).toHaveLength(7)
		expect(sent[0]).toMatchObject({ role: "user", isTruncationMarker: true })
		expect(sent.slice(1)).toEqual(steps(8, 10))
		expect(result.messagesRemoved).toBe(15)
		expect(messages.every((message) => !message.truncationParent)).toBe(true)
	})

	it("measures by size, not by number of messages", () => {
		const messages = [request("task"), ...steps(1, 4)]
		const tokens = one(messages)
		tokens[2] = 1000
		expect(getEffectiveApiHistory(truncateHistory(messages, tokens, 500).messages)).toHaveLength(1 + 6)
	})

	it("never sends a tool result without its call, whatever the cut", () => {
		const notice: ApiMessage = { role: "user", ts: 12, content: "<sysmsg>budget</sysmsg>", isContextStatus: true }
		const messages = [request("task"), ...step(1), notice, ...step(2), notice, notice, ...steps(3, 8)]
		for (let keep = 0; keep <= messages.length; keep++) {
			const result = truncateHistory(messages, one(messages), keep)
			const sent = getEffectiveApiHistory(result.messages)
			expect(orphans(sent)).toEqual([])
			expect(sent.at(-1)).toEqual(messages.at(-1))
			expect(sent[0].role).toBe("user")
		}
	})

	it("keeps the last exchange even if it is larger than allowed", () => {
		const messages = [request("task"), ...steps(1, 3)]
		expect(getEffectiveApiHistory(truncateHistory(messages, messages.map(() => 900), 10).messages).slice(1)).toEqual(step(3))
	})

	it("does not separate an answer from its reasoning", () => {
		const reasoning = { type: "reasoning", role: "assistant", encrypted_content: "x", ts: 29 } as unknown as ApiMessage
		const messages = [request("task"), ...steps(1, 2), reasoning, ...steps(3, 5)]
		const sent = getEffectiveApiHistory(truncateHistory(messages, one(messages), 6).messages)
		expect(sent[1]).not.toEqual(step(3)[0])
	})

	describe("latest request of the user", () => {
		const marker = (messages: ApiMessage[]) =>
			String(truncateHistory(messages, one(messages), 4).messages.find((m) => m.isTruncationMarker)?.content)

		it("is repeated when it was removed, also if it was an answer to the agent", () => {
			const answer = step(3, "<user_message>\nonly the CSS files\n</user_message>")
			const messages = [request("first task"), ...steps(1, 2), ...answer, ...steps(4, 9)]
			expect(marker(messages)).toContain("<user_message>\nonly the CSS files\n</user_message>")
			expect(marker(messages)).not.toContain("first task")
		})

		it("is not repeated when it is still there", () => {
			const answer = step(9, "<user_message>\nonly the CSS files\n</user_message>")
			expect(marker([request("first task"), ...steps(1, 8), ...answer])).not.toContain("<user_message>")
		})
	})

	it("works after condensing: the summary is removed and what is sent really shrinks", () => {
		const condensed = [request("task"), ...steps(1, 20)].map((message) => ({ ...message, condenseParent: "c" }))
		const summary: ApiMessage = { role: "user", ts: 900, content: "summary", isSummary: true, condenseId: "c" }
		const messages = [...condensed, summary, ...steps(100, 109)]
		const result = truncateHistory(messages, one(messages), 10)
		expect(getEffectiveApiHistory(result.messages).slice(1)).toEqual(steps(105, 109))
	})

	it("can be repeated, leaving a single notice", () => {
		const messages = [request("task"), ...steps(1, 10)]
		const first = truncateHistory(messages, one(messages), 10).messages
		const longer = [...first, ...steps(11, 15)]
		const sent = getEffectiveApiHistory(truncateHistory(longer, one(longer), 8).messages)
		expect(sent.filter((message) => message.isTruncationMarker)).toHaveLength(1)
		expect(sent.slice(1)).toEqual(steps(12, 15))
		expect(String(sent[0].content)).toContain("task")
	})

	it("brings everything back when the marker is removed by a rewind", () => {
		const messages = [request("task"), ...steps(1, 10)]
		const result = truncateHistory(messages, one(messages), 6)
		const rewound = cleanupAfterTruncation(result.messages.filter((message) => !message.isTruncationMarker))
		expect(rewound).toEqual(messages)
	})

	it("does nothing when everything fits", () => {
		const messages = [request("task"), ...steps(1, 2)]
		const result = truncateHistory(messages, one(messages), 100)
		expect(result.messages).toBe(messages)
		expect(result.messagesRemoved).toBe(0)
	})
})

describe("manageContext with truncation", () => {
	const createMessage = vi.fn()
	const apiHandler: any = {
		createMessage,
		countTokens: async (content: unknown[]) =>
			content.reduce<number>((sum, block) => sum + Math.ceil(JSON.stringify(block).length / 4), 0),
		getModel: () => ({ id: "local", info: {} }),
	}
	const messages = [request("task"), ...Array.from({ length: 40 }, (_, i) => step(i + 1, "x".repeat(2000))).flat()]
	const run = (options: object) =>
		manageContext({
			messages,
			totalTokens: 20_000,
			contextWindow: 100_000,
			maxTokens: 8_000,
			apiHandler,
			autoCondenseContext: true,
			autoCondenseContextPercent: 75,
			systemPrompt: "system prompt",
			taskId: "t",
			profileThresholds: {},
			currentProfileId: "default",
			strategy: "truncate",
			...options,
		})

	beforeEach(() => {
		createMessage.mockReset()
	})

	it("keeps the requested share at the threshold, without calling the model", async () => {
		const result = await run({ totalTokens: 78_000, truncateKeepPercent: 30 })
		expect(createMessage).not.toHaveBeenCalled()
		expect(result.newContextTokensAfterTruncation! / result.prevContextTokens).toBeGreaterThan(0.24)
		expect(result.newContextTokensAfterTruncation! / result.prevContextTokens).toBeLessThan(0.32)
	})

	describe("smart share", () => {
		const kept = async (threshold: number, options = {}) => {
			const totalTokens = threshold * 1000
			const result = await run({ totalTokens, autoCondenseContextPercent: threshold, ...options })
			return result.newContextTokensAfterTruncation! / result.prevContextTokens
		}

		it("follows the curve near the limit and never leaves more than half of the threshold", async () => {
			expect(await kept(80)).toBeLessThan(0.42)
			for (const threshold of [25, 40, 50, 60]) {
				expect(await kept(threshold)).toBeLessThanOrEqual(0.51)
			}
		})

		it("does not keep more than 128K tokens in huge windows", async () => {
			const huge = { contextWindow: 1_000_000, totalTokens: 850_000, autoCondenseContextPercent: 80 }
			expect((await run(huge)).newContextTokensAfterTruncation).toBeLessThanOrEqual(129_000)
		})

		it("lets small windows be used: the space for the answer is at most 20%", async () => {
			const small = { contextWindow: 16_384, maxTokens: -1, autoCondenseContext: false }
			expect((await run({ ...small, totalTokens: 9_500 })).messages).toBe(messages)
			expect((await run({ ...small, totalTokens: 11_500 })).messagesRemoved).toBeGreaterThan(0)
		})

		it("considers it full when the server says so", async () => {
			expect(await kept(25, { force: true })).toBeLessThan(0.4)
		})
	})

	it("does not touch the conversation below the threshold", async () => {
		expect((await run({})).messages).toBe(messages)
	})

	it("ends below the threshold even if asked to keep almost everything", async () => {
		const result = await run({ totalTokens: 78_000, truncateKeepPercent: 90 })
		expect(result.newContextTokensAfterTruncation).toBeLessThan(75_000)
	})

	it("reduces when the server says it does not fit, although it seemed to", async () => {
		const result = await run({ force: true })
		expect(result.messagesRemoved).toBeGreaterThan(0)
	})

	it("is the fallback when condensing fails, only if there is no room left", async () => {
		createMessage.mockImplementation(() => {
			throw new Error("too long")
		})
		vi.spyOn(console, "error").mockImplementation(() => {})
		const withRoom = await run({ strategy: "condense", totalTokens: 78_000 })
		expect(withRoom.messages).toBe(messages)
		expect(withRoom.error).toBeTruthy()
		expect((await run({ strategy: "condense", force: true })).messagesRemoved).toBeGreaterThan(0)
	})

	it("leaves a short conversation as it is when the notice weighs more than what it replaces", async () => {
		const short = [request("hi"), ...step(1, "ok"), ...step(2, "ok")]
		const options = { apiHandler, systemPrompt: "x".repeat(20_000), prevContextTokens: 5_855, keepPercent: 50 }
		const result = await truncateContext({ messages: short, ...options })
		expect(result.messages).toBe(short)
		expect(result.truncationId).toBeUndefined()

		const long = await truncateContext({ messages, ...options, prevContextTokens: 30_000 })
		expect(long.newContextTokensAfterTruncation).toBeLessThan(30_000)
	})
})

describe("getContextActions", () => {
	const long = [request("task"), ...Array.from({ length: 40 }, (_, i) => step(i + 1, "x".repeat(2000))).flat()]

	it("offers nothing in a conversation that just started", async () => {
		const short = [request("hi"), ...step(1, "ok")]
		expect(await getContextActions(short, 94)).toEqual({ canTruncate: false, canCondense: false })
	})

	it("offers both in a long conversation", async () => {
		expect(await getContextActions(long, 60)).toEqual({ canTruncate: true, canCondense: true })
	})

	it("does not offer condensing right after doing it", async () => {
		const summary: ApiMessage = { role: "user", ts: 999, content: "s".repeat(20_000), isSummary: true }
		expect((await getContextActions([...long, summary], 60)).canCondense).toBe(false)
	})
})
