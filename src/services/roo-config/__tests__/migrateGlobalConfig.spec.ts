// C39.01: real files in a temporary home; nothing here is mocked except the home folder.
import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"

import {
	GLOBAL_MIGRATION_MARKER,
	getGlobalRooDirectory,
	getProjectRooDirectoriesForCwd,
	getRooDirectoriesForCwd,
	isReplacedByCurrentConfig,
	resolveProjectConfigPath,
} from "../index"
import { migrateGlobalConfigDirectory } from "../migrateGlobalConfig"

const homedir = vi.hoisted(() => ({ value: "" }))
vi.mock("os", async (importOriginal) => {
	const actual = await importOriginal<typeof import("os")>()
	return { ...actual, default: { ...actual, homedir: () => homedir.value }, homedir: () => homedir.value }
})

let home: string
const at = (...parts: string[]) => path.join(home, ...parts)
const write = async (file: string, content: string) => {
	await fs.mkdir(path.dirname(at(file)), { recursive: true })
	await fs.writeFile(at(file), content)
}
const read = (file: string) => fs.readFile(at(file), "utf-8")
const exists = (file: string) =>
	fs.lstat(at(file)).then(
		() => true,
		() => false,
	)

beforeEach(async () => {
	home = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "butterfly-config-")))
	homedir.value = home
})

afterEach(() => fs.rm(home, { recursive: true, force: true }))

describe("migrateGlobalConfigDirectory", () => {
	it("copies everything and leaves the original untouched", async () => {
		await write(".rencode/commands/hola.md", "hola")
		await write(".rencode/skills/uno/SKILL.md", "skill")
		await write(".rencode/rules-code/a.md", "regla")

		expect(getGlobalRooDirectory()).toBe(at(".rencode"))
		expect(await migrateGlobalConfigDirectory()).toBe("copied")

		expect(getGlobalRooDirectory()).toBe(at(".butterfly"))
		expect(await read(".butterfly/commands/hola.md")).toBe("hola")
		expect(await read(".butterfly/skills/uno/SKILL.md")).toBe("skill")
		expect(await read(".butterfly/rules-code/a.md")).toBe("regla")
		expect(await read(".rencode/commands/hola.md")).toBe("hola")
		expect((await fs.readdir(home)).sort()).toEqual([".butterfly", ".rencode"])
	})

	it("runs once, so a deleted command does not come back", async () => {
		await write(".rencode/commands/hola.md", "hola")
		await migrateGlobalConfigDirectory()
		await fs.rm(at(".butterfly/commands/hola.md"))

		expect(await migrateGlobalConfigDirectory()).toBe("not-needed")
		expect(await exists(".butterfly/commands/hola.md")).toBe(false)
	})

	it("adds only what is missing when the new folder already exists", async () => {
		await write(".rencode/commands/hola.md", "vieja")
		await write(".rencode/commands/otra.md", "otra")
		await write(".butterfly/commands/hola.md", "nueva")

		expect(await migrateGlobalConfigDirectory()).toBe("copied")
		expect(await read(".butterfly/commands/hola.md")).toBe("nueva")
		expect(await read(".butterfly/commands/otra.md")).toBe("otra")
	})

	it("does not copy git worktrees or the log", async () => {
		await write(".rencode/worktrees/proyecto/a.txt", "a")
		await write(".rencode/cli-debug.log", "log")
		await write(".rencode/commands/worktrees/a.md", "a")

		await migrateGlobalConfigDirectory()
		expect(await exists(".butterfly/worktrees")).toBe(false)
		expect(await exists(".butterfly/cli-debug.log")).toBe(false)
		expect(await exists(".butterfly/commands/worktrees/a.md")).toBe(true)
	})

	it("does nothing on a clean system", async () => {
		expect(await migrateGlobalConfigDirectory()).toBe("not-needed")
		expect(await fs.readdir(home)).toEqual([])
		expect(getGlobalRooDirectory()).toBe(at(".butterfly"))
	})

	it("keeps the folder in use when an older version creates the old one later", async () => {
		await write(".butterfly/commands/hola.md", "hola")
		await migrateGlobalConfigDirectory()
		await write(".rencode/commands/vieja.md", "vieja")

		expect(getGlobalRooDirectory()).toBe(at(".butterfly"))
		expect(await migrateGlobalConfigDirectory()).toBe("not-needed")
	})

	it("keeps relative links working", async () => {
		await write(".rencode/shared/a.md", "a")
		await write("dotfiles/b.md", "b")
		await fs.mkdir(at(".rencode/commands"), { recursive: true })
		await fs.symlink("../shared/a.md", at(".rencode/commands/a.md"))
		await fs.symlink("../../dotfiles/b.md", at(".rencode/commands/b.md"))

		await migrateGlobalConfigDirectory()
		expect(await fs.realpath(at(".butterfly/commands/a.md"))).toBe(at(".butterfly/shared/a.md"))
		expect(await read(".butterfly/commands/b.md")).toBe("b")
	})

	it("copies the content when the old folder is itself a link", async () => {
		await write("dotfiles/rencode/commands/a.md", "a")
		await write("dotfiles/shared.md", "compartido")
		await fs.symlink("../../shared.md", at("dotfiles/rencode/commands/b.md"))
		await fs.symlink("dotfiles/rencode", at(".rencode"))

		expect(await migrateGlobalConfigDirectory()).toBe("copied")
		expect(await read(".butterfly/commands/a.md")).toBe("a")
		expect(await read(".butterfly/commands/b.md")).toBe("compartido")
	})

	it("does not copy a folder onto itself when both are linked", async () => {
		await write(".rencode/commands/a.md", "a")
		await fs.symlink(".rencode", at(".butterfly"))

		expect(await migrateGlobalConfigDirectory()).toBe("not-needed")
		expect(getGlobalRooDirectory()).toBe(at(".butterfly"))
		expect(await read(".butterfly/commands/a.md")).toBe("a")
	})

	it("is safe when several windows start at the same time", async () => {
		for (let i = 0; i < 40; i++) await write(`.rencode/commands/c${i}.md`, String(i))

		const results = await Promise.all(Array.from({ length: 6 }, () => migrateGlobalConfigDirectory()))
		expect(results).not.toContain("failed")
		expect(await fs.readdir(at(".butterfly/commands"))).toHaveLength(40)
		expect((await fs.readdir(home)).sort()).toEqual([".butterfly", ".rencode"])
	})

	it("keeps using the old folder if the copy fails", async () => {
		await write(".rencode/commands/a.md", "a")
		await fs.writeFile(at(".butterfly"), "no es una carpeta")

		const messages: string[] = []
		expect(await migrateGlobalConfigDirectory((m) => messages.push(m))).toBe("failed")
		expect(messages[0]).toContain("still in use")
		expect(getGlobalRooDirectory()).toBe(at(".rencode"))
		expect((await fs.readdir(home)).sort()).toEqual([".butterfly", ".rencode"])
	})

	it("writes the marker inside the new folder only", async () => {
		await write(".rencode/a.md", "a")
		await migrateGlobalConfigDirectory()
		expect(await exists(path.join(".butterfly", GLOBAL_MIGRATION_MARKER))).toBe(true)
		expect(await exists(path.join(".rencode", GLOBAL_MIGRATION_MARKER))).toBe(false)
	})
})

describe("project folders", () => {
	it("reads the legacy folder first and the current one last", () => {
		const cwd = at("proyecto")
		expect(getProjectRooDirectoriesForCwd(cwd)).toEqual([path.join(cwd, ".rencode"), path.join(cwd, ".butterfly")])
		expect(getRooDirectoriesForCwd(cwd)[0]).toBe(at(".butterfly"))
	})

	it("does not read the old global folder as a project when the home folder is open", async () => {
		await write(".rencode/commands/a.md", "a")
		await migrateGlobalConfigDirectory()
		expect(getProjectRooDirectoriesForCwd(home)).toEqual([at(".butterfly")])
		expect(getProjectRooDirectoriesForCwd(home + path.sep)).toEqual([at(".butterfly")])
	})

	it("finds a single file in either folder and creates it in the current one", async () => {
		const cwd = at("proyecto")
		expect(resolveProjectConfigPath(cwd, "mcp.json")).toBe(path.join(cwd, ".butterfly/mcp.json"))
		await write("proyecto/.rencode/mcp.json", "{}")
		expect(resolveProjectConfigPath(cwd, "mcp.json")).toBe(path.join(cwd, ".rencode/mcp.json"))
		await write("proyecto/.butterfly/mcp.json", "{}")
		expect(resolveProjectConfigPath(cwd, "mcp.json")).toBe(path.join(cwd, ".butterfly/mcp.json"))
	})

	it("detects legacy files replaced by a current one", async () => {
		await write("proyecto/.rencode/rules/a.md", "vieja")
		await write("proyecto/.rencode/rules/b.md", "b")
		await write("proyecto/.butterfly/rules/a.md", "nueva")
		const legacy = at("proyecto/.rencode")

		expect(isReplacedByCurrentConfig(path.join(legacy, "rules/a.md"), legacy)).toBe(true)
		expect(isReplacedByCurrentConfig(path.join(legacy, "rules/b.md"), legacy)).toBe(false)
		expect(isReplacedByCurrentConfig(at("otra/a.md"), legacy)).toBe(false)
		expect(isReplacedByCurrentConfig(at("proyecto/.butterfly/rules/a.md"), at("proyecto/.butterfly"))).toBe(false)
	})
})
