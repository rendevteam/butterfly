// C33.10 (2026-12-23): historial compartido con la extensión.

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { historyItemSchema, type HistoryItem } from "@ren-code/types"

const own = vi.hoisted(() => {
	const dir = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "cli-own-"))
	process.env.RENCLI_STORAGE_DIR = dir
	return dir as string
})

import { TaskHistoryStore } from "../../core/task-persistence/TaskHistoryStore"
import { TaskHistory, delegationBlock, timeAgo } from "../history"
import { historyRows } from "../tui/rows"

const item = (id: string, ts: number, extra: Partial<HistoryItem> = {}): HistoryItem => ({
	id, ts, number: 1, task: `tarea ${id}`, tokensIn: 1, tokensOut: 1, totalCost: 0, workspace: "/w", ...extra,
})
let a: string, b: string
const file = (base: string, id: string, name = "history_item.json") => path.join(base, "tasks", id, name)
const put = (base: string, i: HistoryItem) => {
	fs.mkdirSync(path.dirname(file(base, i.id)), { recursive: true })
	fs.writeFileSync(file(base, i.id), JSON.stringify(i))
}
const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"))
const open = async () => {
	const h = new TaskHistory([a, b, own].map((base) => ({ base, globalDir: base })))
	await h.load()
	return h
}

beforeEach(() => {
	a = fs.mkdtempSync(path.join(os.tmpdir(), "cli-a-"))
	b = fs.mkdtempSync(path.join(os.tmpdir(), "cli-b-"))
	fs.rmSync(path.join(own, "tasks"), { recursive: true, force: true })
})
afterEach(() => [a, b].forEach((d) => fs.rmSync(d, { recursive: true, force: true })))
afterAll(() => fs.rmSync(own, { recursive: true, force: true }))

describe("historial compartido", () => {
	it("la extensión lee las tareas del CLI, y el CLI las de la extensión", async () => {
		const store = new TaskHistoryStore(a)
		await store.upsert(item("ext", 10))
		await store.flushIndex()
		const h = await open()
		expect(h.get("ext")).toMatchObject({ task: "tarea ext" })
		await h.upsert(item("cli", 20))
		await h.flush()

		const fresh = new TaskHistoryStore(a)
		await fresh.initialize()
		expect(fresh.getAll().map((i) => i.id)).toEqual(["cli", "ext"])
		expect(historyItemSchema.safeParse(fresh.get("cli")).success).toBe(true)
		fresh.dispose()
		await fresh.flushIndex()
	})

	it("una tarea continuada en el CLI llega actualizada a la extensión", async () => {
		const store = new TaskHistoryStore(a)
		await store.upsert(item("t", 10))
		await store.flushIndex()
		const h = await open()
		await h.upsert(item("t", 99, { tokensIn: 500 }))
		await h.flush()
		const fresh = new TaskHistoryStore(a)
		await fresh.initialize()
		expect(fresh.get("t")).toMatchObject({ ts: 99, tokensIn: 500 })
		fresh.dispose()
		await fresh.flushIndex()
	})

	it("las tareas nuevas van a la extensión", async () => {
		const h = await open()
		await h.upsert(item("nueva", 40))
		expect(fs.existsSync(file(a, "nueva"))).toBe(true)
	})

	it("detecta que la tarea avanzó en VS Code, pero no lo escrito por el CLI", async () => {
		put(a, item("t", 10))
		const h = await open()
		void h.upsert(item("t", 20))
		expect(await h.changedElsewhere("t")).toBe(false)
		put(a, item("t", 30))
		expect(await h.changedElsewhere("t")).toBe(true)
		expect((await h.open("t"))!.item.ts).toBe(30)
		expect(await h.changedElsewhere("t")).toBe(false)
	})

	it("importa a la extensión las tareas del CLI una sola vez y conserva el original", async () => {
		put(own, item("cli", 10))
		put(own, item("abierta", 11))
		for (const id of ["cli", "abierta"]) fs.writeFileSync(file(own, id, "ui_messages.json"), "[]")
		fs.utimesSync(file(own, "cli", "ui_messages.json"), 1, 1)
		const h = await open()
		await h.flush()
		expect(h.baseFor("cli")).toBe(a)
		expect(read(path.join(a, "tasks", "_index.json")).entries.map((e: HistoryItem) => e.id)).toEqual(["cli"])
		// En uso hace un momento: sigue visible desde su sitio y se importará después.
		expect(h.baseFor("abierta")).toBe(own)
		expect(fs.existsSync(file(own, "cli"))).toBe(true)
		await h.delete("cli")
		expect((await open()).get("cli")).toBeUndefined()
	})

	it("conserva lo que VS Code cambió mientras tanto (destacado, título, otras tareas)", async () => {
		put(a, item("t", 10))
		const h = await open()
		put(a, item("t", 10, { isFavorite: true, title: "Mi título" }))
		fs.writeFileSync(path.join(a, "tasks", "_index.json"), JSON.stringify({ version: 1, entries: [item("otra", 5)] }))
		await h.upsert(item("t", 11))
		await h.flush()
		expect(read(file(a, "t"))).toMatchObject({ ts: 11, isFavorite: true, title: "Mi título" })
		expect(read(path.join(a, "tasks", "_index.json")).entries.map((e: HistoryItem) => e.id)).toEqual(["t", "otra"])
	})

	it("quitar el título vuelve al texto original y destacar no pierde datos", async () => {
		put(a, item("t", 10, { title: "x" }))
		const h = await open()
		await h.update("t", { title: undefined })
		await h.update("t", { isFavorite: true })
		expect(read(file(a, "t"))).toEqual(item("t", 10, { isFavorite: true }))
	})

	it("eliminar borra también las subtareas y nada más", async () => {
		put(a, item("padre", 10, { childIds: ["hija"] }))
		put(b, item("hija", 11, { parentTaskId: "padre" }))
		put(a, item("ajena", 12))
		const h = await open()
		await h.delete("padre")
		expect(fs.readdirSync(path.join(a, "tasks")).sort()).toEqual(["_index.json", "ajena"])
		expect(fs.existsSync(file(b, "hija"))).toBe(false)
	})

	it("recupera las tareas antiguas del CLI, sin tocar las incompletas", async () => {
		const dir = path.join(own, "tasks")
		fs.mkdirSync(path.join(dir, "antigua"), { recursive: true })
		fs.mkdirSync(path.join(dir, "vacia"), { recursive: true })
		fs.writeFileSync(file(own, "antigua", "ui_messages.json"), JSON.stringify([{ ts: 7, type: "say", say: "text", text: "hola" }]))
		fs.writeFileSync(
			file(own, "antigua", "api_conversation_history.json"),
			JSON.stringify([{ role: "user", content: "x\n\n# Current Workspace Directory (/mi/carpeta) Files\na" }]),
		)
		const h = await open()
		expect(h.get("antigua")).toMatchObject({ task: "hola", ts: 7, workspace: "/mi/carpeta" })
		expect(h.latest("/mi/carpeta")?.id).toBe("antigua")
		expect(fs.existsSync(file(own, "vacia"))).toBe(false)
		expect((await h.open("antigua"))!.resumable).toBe(true)
	})

	it("no continúa tareas que dependen de una subtarea", () => {
		const parent = item("p", 1, { status: "delegated", awaitingChildId: "h" })
		expect(delegationBlock(parent, () => undefined)).toBe(true)
		expect(delegationBlock(item("h", 1, { parentTaskId: "p" }), () => parent)).toBe(true)
		expect(delegationBlock(item("x", 1), () => undefined)).toBe(false)
	})
})

describe("conversación guardada", () => {
	const ctx = { agentName: "Ada", agentEmoji: "🤖", accent: "#fff" }
	it("muestra los mensajes del usuario y ninguna fila queda viva", () => {
		const rows = historyRows(
			[
				{ ts: 1, type: "say", say: "text", text: "haz esto" },
				{ ts: 2, type: "say", say: "text", text: "a med", partial: true },
				{ ts: 2, type: "say", say: "user_feedback", text: "sigue" },
				{ ts: 3, type: "ask", ask: "resume_task" },
			],
			ctx,
		)
		expect(rows.map((r) => [r.kind, r.title])).toEqual([["user", "haz esto"], ["assistant", "a med"], ["user", "sigue"]])
		expect(rows.some((r) => r.streaming)).toBe(false)
		expect(new Set(rows.map((r) => r.key)).size).toBe(3)
	})
	it("tiempo relativo", () => {
		expect(timeAgo(0, 5 * 60_000)).toBe("hace 5 min")
		expect(timeAgo(0, 30 * 3600_000)).toBe("ayer")
	})
})
