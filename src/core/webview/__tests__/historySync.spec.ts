// C33.11 (2026-12-23): cambios hechos por Butterfly CLI con VS Code abierto.

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { TaskStatus, type HistoryItem } from "@ren-code/types"

import { TaskHistoryStore } from "../../task-persistence/TaskHistoryStore"
import { HistorySync } from "../historySync"

const item = (id: string, ts: number): HistoryItem => ({ id, ts, number: 1, task: id, tokensIn: 0, tokensOut: 0, totalCost: 0 })

describe("HistorySync", () => {
	let base: string, store: TaskHistoryStore, sync: HistorySync, task: any
	const broadcast = vi.fn(async () => {})
	const reopen = vi.fn(async () => {})
	const file = (id: string, name: string) => path.join(base, "tasks", id, name)
	/** Lo que hace el CLI: ficha, mensajes e índice. */
	const cliWrites = (i: HistoryItem, messages: object[] = []) => {
		fs.mkdirSync(path.join(base, "tasks", i.id), { recursive: true })
		fs.writeFileSync(file(i.id, "ui_messages.json"), JSON.stringify(messages))
		fs.writeFileSync(file(i.id, "history_item.json"), JSON.stringify(i))
		fs.writeFileSync(path.join(base, "tasks", "_index.json"), "{}")
	}

	beforeEach(async () => {
		base = fs.mkdtempSync(path.join(os.tmpdir(), "sync-"))
		store = new TaskHistoryStore(base)
		await store.initialize()
		await store.upsert(item("t", 10))
		task = { taskId: "t", taskStatus: TaskStatus.Idle, clineMessages: [{ ts: 10 }] }
		broadcast.mockClear()
		reopen.mockClear()
		sync = new HistorySync({ globalStoragePath: base, store, getCurrentTask: () => task, broadcast, reopen, log: () => {} })
	})
	afterEach(async () => {
		sync.dispose()
		store.dispose()
		await store.flushIndex()
		vi.useRealTimers()
		fs.rmSync(base, { recursive: true, force: true })
	})

	it("sin cambios ajenos no hace nada", async () => {
		await store.upsert(item("t", 11))
		await sync.sync()
		expect(broadcast).not.toHaveBeenCalled()
	})

	it("actualiza, añade y quita tareas, y avisa a la vista", async () => {
		await store.upsert(item("borrada", 1))
		fs.rmSync(path.join(base, "tasks", "borrada"), { recursive: true })
		cliWrites(item("t", 50))
		cliWrites(item("nueva", 60))
		await sync.sync()
		expect(store.getAll().map((i) => [i.id, i.ts])).toEqual([["nueva", 60], ["t", 50]])
		expect(broadcast).toHaveBeenCalledTimes(1)
	})

	it("recarga la tarea abierta cuando el CLI termina, con los mensajes nuevos ya en memoria", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
		cliWrites(item("t", 50), [{ ts: 10 }, { ts: 50 }])
		await sync.sync()
		expect(task.clineMessages).toHaveLength(2)
		expect(reopen).not.toHaveBeenCalled()
		vi.advanceTimersByTime(5000)
		vi.useRealTimers()
		await vi.waitFor(() => expect(reopen).toHaveBeenCalledWith(expect.objectContaining({ ts: 50 }), task))
	})

	it("no toca una tarea que está trabajando en VS Code", async () => {
		task.taskStatus = TaskStatus.Running
		cliWrites(item("t", 50), [{ ts: 50 }])
		await sync.sync()
		expect(task.clineMessages).toEqual([{ ts: 10 }])
	})

	it("reacciona solo, por el cambio en la carpeta", async () => {
		await sync.start()
		cliWrites(item("nueva", 60))
		await vi.waitFor(() => expect(broadcast).toHaveBeenCalled(), { timeout: 4000 })
		expect(store.get("nueva")?.ts).toBe(60)
	})
})
