// C32.01 (2026-12-23): Reset desde 0 — inventario y borrado de archivos globales.

import * as path from "path"
import * as os from "os"
import fs from "fs/promises"

const h = vi.hoisted(() => ({ home: "", deleteMock: vi.fn(), env: { remoteName: undefined as string | undefined } }))

vi.mock("vscode", () => ({
	Uri: { file: (p: string) => ({ fsPath: p }) },
	workspace: { fs: { delete: h.deleteMock } },
	env: h.env,
}))
vi.mock("../../../services/roo-config", () => ({
	getGlobalRooDirectory: () => path.join(h.home, ".rencode"),
}))
vi.mock("../../../utils/storage", () => ({
	getStorageBasePath: async (p: string) => p,
}))

import { collectResetInventory, removeResetPaths, moveToFreedesktopTrash } from "../resetFiles"

describe("resetFiles", () => {
	let storage: string

	beforeEach(async () => {
		h.home = await fs.mkdtemp(path.join(os.tmpdir(), "reset-home-"))
		storage = path.join(h.home, "storage")
		const g = path.join(h.home, ".rencode")
		await fs.mkdir(path.join(g, "commands"), { recursive: true })
		await fs.writeFile(path.join(g, "commands", "a.md"), "a")
		await fs.writeFile(path.join(g, "commands", "b.md"), "b")
		await fs.mkdir(path.join(g, "skills", "s1"), { recursive: true })
		await fs.mkdir(path.join(g, "skills-code", "s2"), { recursive: true })
		await fs.mkdir(path.join(g, "skillsets"), { recursive: true }) // no debe contarse
		await fs.mkdir(path.join(storage, "settings"), { recursive: true })
		await fs.writeFile(path.join(storage, "settings", "mcp_settings.json"), "{}")
		h.deleteMock.mockReset()
		h.env.remoteName = undefined
		process.env.XDG_DATA_HOME = path.join(h.home, "xdg")
	})

	afterEach(async () => {
		await fs.rm(h.home, { recursive: true, force: true })
		delete process.env.XDG_DATA_HOME
	})

	it("lista solo rutas globales existentes con su cantidad", async () => {
		const entries = await collectResetInventory({ globalStoragePath: storage, taskCount: 7 })
		const by = Object.fromEntries(entries.map((e) => [e.category, e]))

		expect(by.commands.count).toBe(2)
		expect(by.skills.paths.map((p) => path.basename(p)).sort()).toEqual(["skills", "skills-code"])
		expect(by.skills.count).toBe(2)
		expect(by.rules.paths).toEqual([])
		expect(by.summaries.count).toBe(0)
		expect(by.mcp.count).toBe(1)
		expect(by.taskHistory).toEqual({ category: "taskHistory", paths: [], count: 7 })
	})

	it("borra solo las categorías elegidas con el modo pedido", async () => {
		const entries = await collectResetInventory({ globalStoragePath: storage, taskCount: 0 })
		const failed = await removeResetPaths(entries, ["commands"], true)

		expect(failed).toEqual([])
		expect(h.deleteMock).toHaveBeenCalledTimes(1)
		expect(h.deleteMock).toHaveBeenCalledWith(
			{ fsPath: path.join(h.home, ".rencode", "commands") },
			{ recursive: true, useTrash: true },
		)
	})

	it("si la papelera falla, reporta la ruta y no reintenta borrado definitivo", async () => {
		h.deleteMock.mockRejectedValue(new Error("trash unavailable"))
		const entries = await collectResetInventory({ globalStoragePath: storage, taskCount: 0 })
		const failed = await removeResetPaths(entries, ["mcp"], true)

		expect(failed).toEqual([
			{ path: path.join(storage, "settings", "mcp_settings.json"), reason: "trash unavailable" },
		])
		expect(h.deleteMock).toHaveBeenCalledTimes(1)
	})

	it("en sesión remota Linux mueve a la papelera freedesktop (recuperable)", async () => {
		if (process.platform !== "linux") return
		h.env.remoteName = "ssh-remote"
		const entries = await collectResetInventory({ globalStoragePath: storage, taskCount: 0 })
		const failed = await removeResetPaths(entries, ["commands"], true)

		const trash = path.join(h.home, "xdg", "Trash")
		expect(failed).toEqual([])
		expect(h.deleteMock).not.toHaveBeenCalled()
		await expect(fs.access(path.join(h.home, ".rencode", "commands"))).rejects.toThrow()
		expect((await fs.readdir(path.join(trash, "files", "commands"))).sort()).toEqual(["a.md", "b.md"])
		const info = await fs.readFile(path.join(trash, "info", "commands.trashinfo"), "utf8")
		expect(info).toMatch(/^\[Trash Info\]\nPath=\/.*\/\.rencode\/commands\nDeletionDate=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\n$/)
	})

	it("con borrado definitivo en remoto no usa la papelera propia", async () => {
		h.env.remoteName = "ssh-remote"
		const entries = await collectResetInventory({ globalStoragePath: storage, taskCount: 0 })
		await removeResetPaths(entries, ["commands"], false)
		expect(h.deleteMock).toHaveBeenCalledWith(expect.anything(), { recursive: true, useTrash: false })
	})

	it("no pisa entradas existentes de la papelera: usa nombre.2", async () => {
		const trash = path.join(h.home, "t")
		const a = path.join(h.home, "x", "dup")
		const b = path.join(h.home, "y", "dup")
		await fs.mkdir(path.dirname(a), { recursive: true })
		await fs.mkdir(path.dirname(b), { recursive: true })
		await fs.writeFile(a, "1")
		await fs.writeFile(b, "2")

		expect(path.basename(await moveToFreedesktopTrash(a, trash))).toBe("dup")
		expect(path.basename(await moveToFreedesktopTrash(b, trash))).toBe("dup.2")
		expect(await fs.readFile(path.join(trash, "files", "dup"), "utf8")).toBe("1")
		expect(await fs.readFile(path.join(trash, "files", "dup.2"), "utf8")).toBe("2")
		expect(await fs.readdir(path.join(trash, "info"))).toHaveLength(2)
	})

	it("si el rename falla, el original queda intacto y no deja .trashinfo huérfano", async () => {
		const trash = path.join(h.home, "t")
		const missing = path.join(h.home, "no-existe")
		await expect(moveToFreedesktopTrash(missing, trash)).rejects.toThrow()
		expect(await fs.readdir(path.join(trash, "info"))).toEqual([])
	})
})
