// C33.05 (2026-12-23): Butterfly CLI — configuración del wizard, proveedores y reset.

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

const h = vi.hoisted(() => {
	const nfs = require("node:fs") as typeof import("node:fs")
	const nos = require("node:os") as typeof import("node:os")
	const npath = require("node:path") as typeof import("node:path")
	const home = nfs.mkdtempSync(npath.join(nos.tmpdir(), "cli-wizard-"))
	process.env.RENCLI_STORAGE_DIR = npath.join(home, ".rencli")
	return { home }
})

vi.mock("../../services/roo-config", () => ({
	getGlobalRooDirectory: () => path.join(h.home, ".rencode"),
}))

import {
	INSTRUCTIONS_FILE,
	SETTINGS_FILE,
	customContextWindow,
	getConfig,
	isConfigured,
	readInstructions,
	readSettingsFile,
	reloadConfig,
	saveAgent,
	saveProvider,
	writeInstructions,
	writeSettingsFile,
} from "../config"
import { importExtensionSettings } from "../import-settings"
import {
	PROVIDERS,
	describeApi,
	describeConnectionError,
	findProvider,
	parseContextWindow,
	toProviderSettings,
	withContextWindow,
} from "../providers"
import { collectCliResetInventory, runCliReset, ALWAYS_PATHS } from "../reset"
import { identityFrom } from "../tui/identity"

const storage = process.env.RENCLI_STORAGE_DIR!

beforeEach(() => {
	fs.rmSync(h.home, { recursive: true, force: true })
	fs.mkdirSync(storage, { recursive: true })
	for (const k of Object.keys(process.env)) if (k.startsWith("RENCLI_") && k !== "RENCLI_STORAGE_DIR") delete process.env[k]
	process.env.XDG_DATA_HOME = path.join(h.home, "xdg")
	reloadConfig()
})

afterAll(() => fs.rmSync(h.home, { recursive: true, force: true }))

describe("config", () => {
	it("sin settings.json no hay proveedor → wizard", () => {
		expect(isConfigured(reloadConfig())).toBe(false)
	})

	it("lee el formato legacy (C31) como OpenAI Compatible", () => {
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ provider: "openai-compatible", baseUrl: "http://x/v1", model: "m", apiKey: "k" }))
		const cfg = reloadConfig()
		expect(cfg.apiConfiguration).toMatchObject({ apiProvider: "openai", openAiBaseUrl: "http://x/v1", openAiModelId: "m", openAiApiKey: "k" })
		expect(isConfigured(cfg)).toBe(true)
	})

	it("RENCLI_* tiene prioridad sobre settings.json", () => {
		writeSettingsFile({ apiConfiguration: { apiProvider: "openai", openAiModelId: "a", openAiBaseUrl: "http://a" } })
		process.env.RENCLI_MODEL = "b"
		expect(reloadConfig().apiConfiguration).toMatchObject({ openAiModelId: "b", openAiBaseUrl: "http://a" })
	})

	it("guarda con permisos 0600 y elimina las keys legacy", () => {
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ provider: "ollama", model: "x" }))
		writeSettingsFile({ agent: { name: "Ada" }, apiConfiguration: { apiProvider: "ollama" }, provider: undefined, model: undefined })
		expect(fs.statSync(SETTINGS_FILE).mode & 0o777).toBe(0o600)
		expect(readSettingsFile()).toEqual({ agent: { name: "Ada" }, apiConfiguration: { apiProvider: "ollama" } })
	})
})

describe("identidad", () => {
	it("defaults y paleta de la extensión (tema oscuro)", () => {
		expect(identityFrom({})).toEqual({ name: "Ren", emoji: "🤖", accent: "#7d97f5" })
		expect(identityFrom({ name: "  Ada ", icon: "zap", color: "mint" })).toEqual({ name: "Ada", emoji: "⚡", accent: "#2fe0b5" })
		expect(identityFrom({ icon: "nope", color: "nope" }).emoji).toBe("🤖")
	})
})

describe("proveedores", () => {
	it("excluye los que necesitan VS Code, OAuth o credenciales cloud", () => {
		const ids = PROVIDERS.map((p) => p.id)
		for (const out of ["vscode-lm", "openai-codex", "zoo-gateway", "bedrock", "vertex"]) expect(ids).not.toContain(out)
		expect(ids).toEqual(expect.arrayContaining(["openai", "ollama", "lmstudio", "litellm", "openrouter", "anthropic"]))
	})

	it("arma ProviderSettings: recorta la URL y omite opcionales vacíos", () => {
		const def = findProvider("openai")!
		expect(toProviderSettings(def, { openAiBaseUrl: " http://h:1/v1/ ", openAiApiKey: "" }, "m")).toEqual({
			apiProvider: "openai",
			openAiBaseUrl: "http://h:1/v1",
			openAiModelId: "m",
		})
	})

	it("lista modelos de /v1/models con la API key", async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ id: "a" }, { id: "b" }] }) })
		vi.stubGlobal("fetch", fetchMock)
		const models = await findProvider("openai")!.listModels({ openAiBaseUrl: "http://h/v1", openAiApiKey: "k" })
		expect(models).toEqual(["a", "b"])
		expect(fetchMock.mock.calls[0][0]).toBe("http://h/v1/models")
		expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer k" })
		vi.unstubAllGlobals()
	})

	it("explica errores de conexión y de API key", async () => {
		expect(describeConnectionError({ cause: { code: "ECONNREFUSED" } })).toMatch(/conexión rechazada/)
		expect(describeConnectionError({ name: "TimeoutError" })).toMatch(/no respondió/)
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }))
		await expect(findProvider("openai")!.listModels({ openAiBaseUrl: "http://h/v1" })).rejects.toThrow(/401.*API key/)
		vi.unstubAllGlobals()
	})

	it("describeApi muestra etiqueta, modelo y endpoint", () => {
		expect(describeApi({ apiProvider: "ollama", ollamaModelId: "q", ollamaBaseUrl: "http://o" })).toEqual({
			provider: "Ollama",
			model: "q",
			endpoint: "http://o",
		})
	})
})

describe("configuración incompleta → wizard", () => {
	it.each([
		[{ apiProvider: "openai", openAiModelId: "m" }, false],
		[{ apiProvider: "openai", openAiBaseUrl: "http://h/v1" }, false],
		[{ apiProvider: "openai", openAiBaseUrl: "http://h/v1", openAiModelId: "m" }, true],
		[{ apiProvider: "ollama" }, false],
		[{ apiProvider: "ollama", ollamaModelId: "q" }, true],
		[{ apiProvider: "anthropic" }, false],
		[{ apiProvider: "anthropic", apiKey: "k" }, true],
	])("%j → %s", (apiConfiguration, expected) => {
		writeSettingsFile({ apiConfiguration: apiConfiguration as any })
		expect(isConfigured(reloadConfig())).toBe(expected)
	})
})

describe("importar configuración de la extensión", () => {
	const file = path.join(h.home, "export.json")
	const write = (d: unknown) => fs.writeFileSync(file, typeof d === "string" ? d : JSON.stringify(d))
	const ollama = { id: "1", apiProvider: "ollama", ollamaModelId: "q" }

	it("toma el perfil activo, la identidad y el idioma; ignora valores inválidos", () => {
		write({
			providerProfiles: { currentApiConfigName: "b", apiConfigs: { a: { id: "2", apiProvider: "anthropic", apiKey: "k" }, b: ollama } },
			globalSettings: { agentName: "Ada", agentIcon: "zap", agentColor: "nope", language: "es" },
		})
		const r = importExtensionSettings(`'${file}'`)
		expect(r).toMatchObject({ profileName: "b", agent: { name: "Ada", icon: "zap" }, language: "es", warnings: [] })
		expect(r.agent.color).toBeUndefined()
		expect(r.apiConfiguration).toEqual({ apiProvider: "ollama", ollamaModelId: "q" })
	})

	it("si el perfil activo no sirve en el CLI usa otro y avisa", () => {
		write({ providerProfiles: { currentApiConfigName: "vs", apiConfigs: { ok: ollama, vs: { id: "3", apiProvider: "vscode-lm" } } } })
		const r = importExtensionSettings(file)
		expect(r.profileName).toBe("ok")
		expect(r.warnings).toHaveLength(1)
	})

	it("errores legibles y sin filtrar el contenido del archivo", () => {
		expect(() => importExtensionSettings(path.join(h.home, "no.json"))).toThrow(/no existe/)
		write("sk-secreto")
		expect(() => importExtensionSettings(file)).toThrow(/^el archivo no es un JSON válido$/)
		write({ otra: 1 })
		expect(() => importExtensionSettings(file)).toThrow(/no es una configuración exportada/)
		write({ providerProfiles: { currentApiConfigName: "x", apiConfigs: { x: { id: "1", apiProvider: "anthropic" } } } })
		expect(() => importExtensionSettings(file)).toThrow(/incompleta/)
	})
})

describe("reset del CLI", () => {
	const seed = () => {
		writeSettingsFile({ agent: { name: "Ada" }, apiConfiguration: { apiProvider: "openai", openAiApiKey: "secreto" } })
		fs.mkdirSync(path.join(h.home, ".rencode", "commands"), { recursive: true })
		fs.writeFileSync(path.join(h.home, ".rencode", "commands", "a.md"), "a")
		fs.mkdirSync(path.join(storage, "tasks", "t1"), { recursive: true })
	}

	it("ofrece solo categorías del CLI (sin MCP) y cuenta tareas", async () => {
		seed()
		const entries = await collectCliResetInventory()
		expect(entries.map((e) => e.category)).toEqual(["commands", "skills", "rules", "summaries", "taskHistory"])
		expect(entries.find((e) => e.category === "taskHistory")!.count).toBe(1)
	})

	it("sin marcar nada borra solo la configuración; los archivos quedan", async () => {
		seed()
		const failed = await runCliReset(await collectCliResetInventory(), [], true)
		expect(failed).toEqual([])
		for (const p of ALWAYS_PATHS) expect(fs.existsSync(p)).toBe(false)
		expect(fs.existsSync(path.join(h.home, ".rencode", "commands", "a.md"))).toBe(true)
		expect(fs.existsSync(path.join(storage, "tasks", "t1"))).toBe(true)
	})

	it("la configuración (con la API key) nunca va a la papelera", async () => {
		if (process.platform !== "linux") return
		seed()
		await runCliReset(await collectCliResetInventory(), ["commands"], true)
		const trashFiles = fs.readdirSync(path.join(h.home, "xdg", "Trash", "files"))
		expect(trashFiles).toEqual(["commands"])
		expect(fs.existsSync(path.join(h.home, ".rencode", "commands"))).toBe(false)
		expect(isConfigured(reloadConfig())).toBe(false)
	})
})

// C35.09 (2026-12-23): /settings.
describe("ajustes", () => {
	it("guarda las instrucciones en un .md privado y lo borra al vaciarlas", () => {
		expect(readInstructions()).toBe("")
		writeInstructions("Sé breve.\n\n")
		expect(readInstructions()).toBe("Sé breve.\n")
		expect(fs.statSync(INSTRUCTIONS_FILE).mode & 0o777).toBe(0o600)
		writeInstructions("  \n")
		expect(fs.existsSync(INSTRUCTIONS_FILE)).toBe(false)
	})

	it("cambia la identidad sin tocar el resto", () => {
		writeSettingsFile({ language: "en", agentName: "Vieja" })
		saveAgent({ name: "Luna" })
		expect(getConfig()).toMatchObject({ language: "en", agent: { name: "Luna", icon: "bot" }, showReasoning: true })
		expect(readSettingsFile().agentName).toBeUndefined()
	})

	it("el mismo proveedor conserva lo que el formulario no muestra; otro, no", () => {
		const info = { maxTokens: null, contextWindow: 262_144, supportsPromptCache: false }
		writeSettingsFile({
			apiConfiguration: { apiProvider: "openai", openAiBaseUrl: "http://a/v1", openAiApiKey: "vieja", openAiModelId: "m", openAiCustomModelInfo: info },
		})
		process.env.RENCLI_MODEL = "del-entorno"
		saveProvider({ apiProvider: "openai", openAiBaseUrl: "http://b/v1", openAiModelId: "n" })
		const api = getConfig().apiConfiguration
		expect(api).toMatchObject({ openAiBaseUrl: "http://b/v1", openAiModelId: "n", openAiCustomModelInfo: info })
		// La clave se vació en el formulario: no reaparece la anterior.
		expect(api?.openAiApiKey).toBeUndefined()
		saveProvider({ apiProvider: "ollama", ollamaModelId: "q" })
		expect(getConfig().apiConfiguration).toEqual({ apiProvider: "ollama", ollamaModelId: "q" })
	})

	it("la ventana de contexto se guarda exacta y sobrevive a un cambio de modelo", () => {
		expect(["262144", "262.144", " 262,144 "].map(parseContextWindow)).toEqual([262_144, 262_144, 262_144])
		expect(["", "0", "1023", "262k", "-5000", "1e6"].map(parseContextWindow)).toEqual(Array(6).fill(undefined))
		expect(customContextWindow()).toBe(128_000)
		const api = { apiProvider: "openai", openAiBaseUrl: "http://a/v1", openAiModelId: "m" } as const
		const info = { maxTokens: 5, contextWindow: 1, supportsPromptCache: true }
		expect(withContextWindow({ ...api, openAiCustomModelInfo: info }, 9000).openAiCustomModelInfo).toEqual({ ...info, contextWindow: 9000 })
		saveProvider(withContextWindow(api, 262_144))
		saveProvider({ ...api, openAiModelId: "otro" })
		expect(customContextWindow()).toBe(262_144)
	})

	it("«Comenzar desde 0» manda las instrucciones a la papelera", async () => {
		writeInstructions("Sé breve.")
		expect(await runCliReset([], [], false)).toEqual([])
		expect(fs.existsSync(INSTRUCTIONS_FILE)).toBe(false)
		if (process.platform === "linux")
			expect(fs.readdirSync(path.join(h.home, "xdg", "Trash", "files"))).toContain("instructions.md")
	})
})
