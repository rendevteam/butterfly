// C39: projects that still use the previous names (.rencode, .rooignore, .roomodes), on their
// own or next to the current ones. Real files in a temporary folder; only VS Code is simulated.
import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"
import * as yaml from "yaml"

const env = vi.hoisted(() => ({ home: "", cwd: "" }))

vi.mock("os", async (importOriginal) => {
	const actual = await importOriginal<typeof import("os")>()
	return { ...actual, default: { ...actual, homedir: () => env.home }, homedir: () => env.home }
})

vi.mock("vscode", () => {
	const disposable = { dispose: () => {} }
	return {
		workspace: {
			get workspaceFolders() {
				return [{ uri: { fsPath: env.cwd }, name: "proyecto", index: 0 }]
			},
			getConfiguration: () => ({ get: (_key: string, fallback: unknown) => fallback }),
			getWorkspaceFolder: () => undefined,
			createFileSystemWatcher: () => ({
				onDidCreate: () => disposable,
				onDidChange: () => disposable,
				onDidDelete: () => disposable,
				dispose: () => {},
			}),
		},
		window: { showErrorMessage: vi.fn(), showWarningMessage: vi.fn(), activeTextEditor: undefined },
		RelativePattern: class {
			constructor(
				public base: string,
				public pattern: string,
			) {}
		},
		Uri: { file: (fsPath: string) => ({ fsPath }) },
	}
})

// The setup file loads this module before the simulated VS Code exists.
vi.mock("../../../utils/path", async (importOriginal) => ({
	...(await importOriginal<typeof import("../../../utils/path")>()),
	getWorkspacePath: () => env.cwd,
}))

import { CustomModesManager } from "../../../core/config/CustomModesManager"
import { RooIgnoreController } from "../../../core/ignore/RooIgnoreController"
import { RooProtectedController } from "../../../core/protect/RooProtectedController"
import { addCustomInstructions, loadRuleFiles } from "../../../core/prompts/sections/custom-instructions"
import { getCommand, getCommands } from "../../command/commands"
import { SimpleInstaller } from "../../marketplace/SimpleInstaller"
import { McpHub } from "../../mcp/McpHub"
import { createRule, deleteRule, getRules, getRulesDirectoryPath, resolveRuleFile } from "../../rules/rules"
import { SkillsManager } from "../../skills/SkillsManager"
import { resolveProjectFile } from "../index"

let root: string
const at = (relativePath: string) => path.join(env.cwd, relativePath)
const write = async (relativePath: string, content: string) => {
	await fs.mkdir(path.dirname(at(relativePath)), { recursive: true })
	await fs.writeFile(at(relativePath), content)
}
const read = (relativePath: string) => fs.readFile(at(relativePath), "utf-8")
const exists = (relativePath: string) =>
	fs.access(at(relativePath)).then(
		() => true,
		() => false,
	)

beforeEach(async () => {
	root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "butterfly-legacy-")))
	env.home = path.join(root, "home")
	env.cwd = path.join(root, "proyecto")
	await fs.mkdir(env.home)
	await fs.mkdir(env.cwd)
})

afterEach(() => fs.rm(root, { recursive: true, force: true }))

describe("commands", () => {
	it("reads both folders and prefers the current one", async () => {
		await write(".rencode/commands/solo-vieja.md", "vieja")
		await write(".rencode/commands/ambas.md", "vieja")
		await write(".butterfly/commands/ambas.md", "nueva")

		const commands = await getCommands(env.cwd)
		const byName = (name: string) => commands.filter((command) => command.name === name)
		expect(byName("solo-vieja")).toMatchObject([{ content: "vieja", source: "project" }])
		expect(byName("ambas")).toMatchObject([{ content: "nueva", filePath: at(".butterfly/commands/ambas.md") }])

		expect((await getCommand(env.cwd, "ambas"))?.content).toBe("nueva")
		expect((await getCommand(env.cwd, "solo-vieja"))?.filePath).toBe(at(".rencode/commands/solo-vieja.md"))
	})
})

describe("rules", () => {
	const input = { scope: "project", kind: "generic" } as const

	it("lists, opens and deletes rules from both folders", async () => {
		await write(".rencode/rules/a.md", "vieja")
		await write(".rencode/rules/b.md", "b")
		await write(".butterfly/rules/a.md", "nueva")

		const rules = await getRules(env.cwd)
		expect(rules.map((rule) => path.relative(env.cwd, rule.filePath))).toEqual([
			path.join(".butterfly", "rules", "a.md"),
			path.join(".rencode", "rules", "b.md"),
		])

		expect(await resolveRuleFile(env.cwd, { ...input, relativePath: "b.md" })).toBe(at(".rencode/rules/b.md"))
		await deleteRule(env.cwd, { ...input, relativePath: "b.md" })
		expect(await exists(".rencode/rules/b.md")).toBe(false)
	})

	it("creates new rules in the current folder, without repeating a legacy name", async () => {
		await write(".rencode/rules/a.md", "vieja")

		expect(await createRule(env.cwd, { ...input, fileName: "nueva" })).toBe(at(".butterfly/rules/nueva.md"))
		await expect(createRule(env.cwd, { ...input, fileName: "a" })).rejects.toThrow("already exists")
	})

	it("opens the folder that has the rules", async () => {
		expect(await getRulesDirectoryPath(env.cwd, input)).toBe(at(".butterfly/rules"))
		await write(".rencode/rules/a.md", "vieja")
		expect(await getRulesDirectoryPath(env.cwd, input)).toBe(at(".rencode/rules"))
	})

	it("sends each rule to the model once", async () => {
		await write(".rencode/rules/a.md", "REGLA VIEJA")
		await write(".rencode/rules/b.md", "REGLA B")
		await write(".butterfly/rules/a.md", "REGLA NUEVA")
		await write(".rencode/rules-code/c.md", "MODO VIEJO")
		await write(".butterfly/rules-code/c.md", "MODO NUEVO")

		const rules = await loadRuleFiles(env.cwd)
		expect(rules).toContain("REGLA NUEVA")
		expect(rules).toContain("REGLA B")
		expect(rules).not.toContain("REGLA VIEJA")

		const instructions = await addCustomInstructions("", "", env.cwd, "code")
		expect(instructions).toContain("MODO NUEVO")
		expect(instructions).not.toContain("MODO VIEJO")
	})
})

describe("skills", () => {
	const skill = (name: string, description: string) => `---\nname: ${name}\ndescription: ${description}\n---\nTexto\n`
	const manager = () =>
		new SkillsManager({ cwd: env.cwd, customModesManager: { getCustomModes: async () => [] } } as any)

	it("reads both folders and prefers the current one", async () => {
		await write(".rencode/skills/uno/SKILL.md", skill("uno", "vieja"))
		await write(".rencode/skills/dos/SKILL.md", skill("dos", "dos"))
		await write(".butterfly/skills/uno/SKILL.md", skill("uno", "nueva"))

		const skills = manager()
		await skills.discoverSkills()
		expect(
			skills
				.getSkillsMetadata()
				.map(({ name, description }) => `${name}:${description}`)
				.sort(),
		).toEqual(["dos:dos", "uno:nueva"])
	})

	it("does not create a skill whose name is taken in the legacy folder", async () => {
		await write(".rencode/skills/uno/SKILL.md", skill("uno", "vieja"))
		const skills = manager()
		await skills.discoverSkills()

		await expect(skills.createSkill("uno", "project", "otra")).rejects.toThrow()
		expect(await skills.createSkill("tres", "project", "nueva")).toBe(at(".butterfly/skills/tres/SKILL.md"))
	})

	it("moves a legacy skill inside its own folder", async () => {
		await write(".rencode/skills/uno/SKILL.md", skill("uno", "vieja"))
		const skills = manager()
		await skills.discoverSkills()
		await skills.moveSkill("uno", "project", undefined, "code")

		expect(await exists(".rencode/skills-code/uno/SKILL.md")).toBe(true)
		expect(await exists(".rencode/skills/uno")).toBe(false)
	})
})

describe("ignore files", () => {
	const load = async () => {
		const controller = new RooIgnoreController(env.cwd)
		await controller.initialize()
		return controller
	}

	it("keeps protecting a project that only has .rooignore", async () => {
		await write(".rooignore", "secretos/\n")
		const controller = await load()
		expect(controller.validateAccess("secretos/clave.txt")).toBe(false)
		expect(controller.validateAccess(".rooignore")).toBe(false)
		expect(controller.validateAccess("src/a.ts")).toBe(true)
		expect(controller.getInstructions()).toContain("# .rooignore")
	})

	it("applies both files, and an exception in one does not open the other", async () => {
		await write(".rooignore", "*.env\n")
		await write(".butterflyignore", "secretos/\n!produccion.env\n")
		const controller = await load()

		expect(controller.validateAccess("secretos/clave.txt")).toBe(false)
		expect(controller.validateAccess("produccion.env")).toBe(false)
		expect(controller.validateCommand("cat produccion.env")).toBe("produccion.env")
		expect(controller.validateAccess(".butterflyignore")).toBe(false)
		expect(controller.validateAccess(".rooignore")).toBe(false)
		expect(controller.validateAccess("src/a.ts")).toBe(true)

		const instructions = controller.getInstructions()
		expect(instructions).toContain("# .butterflyignore")
		expect(instructions).toContain("# .rooignore")
	})

	it("keeps the previous rules if a reload fails", async () => {
		await write(".butterflyignore", "secretos/\n")
		const controller = await load()

		await fs.rm(at(".butterflyignore"))
		await fs.mkdir(at(".butterflyignore")) // reading it now fails
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
		await controller.initialize()
		consoleError.mockRestore()
		expect(controller.validateAccess("secretos/clave.txt")).toBe(false)
	})

	it("asks for approval before changing files with either name", () => {
		const controller = new RooProtectedController(env.cwd)
		for (const file of [
			".butterflyignore",
			".butterflymodes",
			".butterfly/mcp.json",
			".rooignore",
			".roomodes",
			".rencode/mcp.json",
		]) {
			expect(controller.isWriteProtected(file)).toBe(true)
		}
	})
})

describe("project modes", () => {
	const mode = (slug: string, roleDefinition: string) => ({ slug, name: slug, roleDefinition, groups: ["read"] })
	const file = (...modes: object[]) => yaml.stringify({ customModes: modes })
	const slugsIn = async (relativePath: string) =>
		(yaml.parse(await read(relativePath)).customModes as { slug: string }[]).map(({ slug }) => slug)

	const context = () => {
		const state = new Map<string, unknown>()
		return {
			globalStorageUri: { fsPath: path.join(root, "almacen") },
			globalState: {
				get: (key: string) => state.get(key),
				update: async (k: string, v: unknown) => state.set(k, v),
			},
		} as any
	}
	const manager = () => new CustomModesManager(context(), async () => {})

	it("joins both files, and the current one wins", async () => {
		await write(".roomodes", file(mode("viejo", "a"), mode("ambos", "vieja")))
		await write(".butterflymodes", file(mode("ambos", "nueva")))

		const modes = await manager().getCustomModes()
		expect(modes.map(({ slug, roleDefinition, source }) => [slug, roleDefinition, source])).toEqual([
			["ambos", "nueva", "project"],
			["viejo", "a", "project"],
		])
	})

	it("edits a mode in the file that defines it and saves new ones in the current file", async () => {
		await write(".roomodes", file(mode("viejo", "a")))
		const modes = manager()

		await modes.updateCustomMode("viejo", { ...mode("viejo", "editado"), source: "project" } as any)
		expect(await exists(".butterflymodes")).toBe(false)
		expect(await read(".roomodes")).toContain("editado")

		await modes.updateCustomMode("nuevo", { ...mode("nuevo", "b"), source: "project" } as any)
		expect(await slugsIn(".butterflymodes")).toEqual(["nuevo"])
		expect(await slugsIn(".roomodes")).toEqual(["viejo"])
	})

	it("deletes a mode from both files, with its rules", async () => {
		await write(".roomodes", file(mode("ambos", "vieja"), mode("otro", "o")))
		await write(".butterflymodes", file(mode("ambos", "nueva")))
		await write(".rencode/rules-ambos/a.md", "a")
		await write(".butterfly/rules-ambos/b.md", "b")
		await write(".rencode/rules-otro/c.md", "c")
		const modes = manager()

		await modes.deleteCustomMode("ambos")
		expect((await modes.getCustomModes()).map(({ slug }) => slug)).toEqual(["otro"])
		expect(await exists(".rencode/rules-ambos")).toBe(false)
		expect(await exists(".butterfly/rules-ambos")).toBe(false)
		expect(await exists(".rencode/rules-otro/c.md")).toBe(true)
	})

	it("exports the rules of both folders and imports them into the current one", async () => {
		await write(".roomodes", file(mode("uno", "a")))
		await write(".rencode/rules-uno/a.md", "vieja")
		await write(".rencode/rules-uno/b.md", "b")
		await write(".butterfly/rules-uno/a.md", "nueva")
		const modes = manager()

		expect(await modes.checkRulesDirectoryHasContent("uno")).toBe(true)
		const exported = await modes.exportModeWithRules("uno")
		expect(yaml.parse(exported.yaml!).customModes[0].rulesFiles).toEqual([
			{ relativePath: "a.md", content: "nueva" },
			{ relativePath: "b.md", content: "b" },
		])

		expect(await modes.importModeWithRules(exported.yaml!, "project")).toMatchObject({ success: true })
		expect(await read(".butterfly/rules-uno/b.md")).toBe("b")
		expect(await exists(".rencode/rules-uno")).toBe(false)
	})

	it("points to the right file after installing from the marketplace", async () => {
		await write(".roomodes", file(mode("viejo", "a")))
		const ctx = context()
		const installer = new SimpleInstaller(ctx, new CustomModesManager(ctx, async () => {}))
		const item = (slug: string) => ({ id: slug, type: "mode", content: yaml.stringify(mode(slug, "x")) }) as any

		expect((await installer.installItem(item("viejo"), { target: "project" })).filePath).toBe(at(".roomodes"))
		expect((await installer.installItem(item("nuevo"), { target: "project" })).filePath).toBe(at(".butterflymodes"))
	})
})

describe("MCP of the project", () => {
	const hub = () => {
		const instance = Object.create(McpHub.prototype)
		instance.providerRef = { deref: () => ({ cwd: env.cwd }) }
		return instance as { getProjectMcpPath(): Promise<string | null> }
	}
	const item = { id: "servidor", type: "mcp", content: '{"command":"x"}' } as any

	it("uses the legacy file while it is the only one", async () => {
		expect(await hub().getProjectMcpPath()).toBeNull()
		await write(".rencode/mcp.json", '{"mcpServers":{"previo":{}}}')
		expect(await hub().getProjectMcpPath()).toBe(at(".rencode/mcp.json"))

		// Installing must not create a second file that hides the servers of the first one
		await new SimpleInstaller({} as any).installItem(item, { target: "project" })
		expect(await exists(".butterfly/mcp.json")).toBe(false)
		expect(Object.keys(JSON.parse(await read(".rencode/mcp.json")).mcpServers)).toEqual(["previo", "servidor"])

		await write(".butterfly/mcp.json", "{}")
		expect(await hub().getProjectMcpPath()).toBe(at(".butterfly/mcp.json"))
	})

	it("creates it in the current folder", async () => {
		await new SimpleInstaller({} as any).installItem(item, { target: "project" })
		expect(await exists(".butterfly/mcp.json")).toBe(true)
	})
})

describe("files opened from the interface", () => {
	it("opens the legacy file instead of an empty new one", async () => {
		expect(resolveProjectFile(env.cwd, "./.butterflymodes")).toBe(at(".butterflymodes"))
		await write(".roomodes", "x")
		await write(".rencode/rules/rules.md", "x")
		expect(resolveProjectFile(env.cwd, "./.butterflymodes")).toBe(at(".roomodes"))
		expect(resolveProjectFile(env.cwd, "./.butterfly/rules/rules.md")).toBe(at(".rencode/rules/rules.md"))
		expect(resolveProjectFile(env.cwd, "./.butterfly/rules/otra.md")).toBe(at(".butterfly/rules/otra.md"))
		expect(resolveProjectFile(env.cwd, "src/a.ts")).toBe(at("src/a.ts"))
	})
})
