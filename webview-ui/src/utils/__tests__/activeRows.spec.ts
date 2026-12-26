import type { ClineMessage } from "@ren-code/types"

import { getActiveRows } from "../activeRows"

let ts = 0
const say = (type: string, text = ""): ClineMessage => ({ ts: ++ts, type: "say", say: type, text }) as ClineMessage
const ask = (type: string, text = ""): ClineMessage => ({ ts: ++ts, type: "ask", ask: type, text }) as ClineMessage
const done = () => say("api_req_started", '{"cost":0}')
const inFlight = () => say("api_req_started", "{}")
const read = () => ask("tool", '{"tool":"readFile"}')

const active = (rows: ClineMessage[], last = rows.at(-1)) => [...getActiveRows(rows, last)].sort((a, b) => a - b)

describe("getActiveRows", () => {
	it("keeps an action active while its result is being processed", () => {
		// The case reported by the user: the file row is no longer the last one
		const rows = [say("user_feedback"), done(), say("context_status"), read(), inFlight()]
		expect(active(rows)).toEqual([2, 3, 4])
	})

	it("ends the action as soon as the model answers", () => {
		for (const answer of [say("reasoning"), say("text"), read(), ask("command")]) {
			expect(active([done(), read(), inFlight(), answer])).toEqual([2, 3])
		}
	})

	it("keeps every action of the same step active, also while the next ones run", () => {
		expect(active([done(), read(), read(), ask("command")])).toEqual([1, 2, 3])
		expect(active([done(), read(), read(), inFlight()])).toEqual([1, 2, 3])
	})

	it("is not confused by rows the extension adds after the request", () => {
		for (const extra of ["checkpoint_saved", "context_status", "api_req_retry_delayed", "api_req_rate_limit_wait"]) {
			expect(active([done(), read(), inFlight(), say(extra)])).toContain(1)
		}
		expect(active([done(), read(), say("checkpoint_saved")])).toContain(1)
	})

	it("keeps an action active while it waits for approval", () => {
		expect(active([done(), say("text"), read()])).toContain(2)
	})

	it("has nothing in progress when the task has stopped", () => {
		for (const last of ["completion_result", "resume_task", "resume_completed_task", "api_req_failed", "followup"]) {
			// The last message may not be shown as a row
			expect(active([done(), read(), inFlight()], ask(last))).toEqual([])
		}
		expect(active([])).toEqual([])
	})

	it("does not revive old actions or requests that were cancelled", () => {
		const cancelled = say("api_req_started", '{"cancelReason":"user_cancelled"}')
		expect(active([done(), read(), cancelled, say("user_feedback"), inFlight()])).toEqual([3, 4])
		expect(active([done(), read(), done(), say("text"), done(), read(), inFlight()])).toEqual([5, 6])
	})

	it("shows the agent as stuck while it waits for guidance", () => {
		expect(active([done(), read(), ask("mistake_limit_reached")])).toEqual([2])
	})
})
