import { describe, it, expect, vi, beforeEach } from "vitest"

import {
	resolveAutocompleteConfig,
	DEFAULT_BASE_URL,
	DEFAULT_MODEL_ID,
} from "../config"
import { buildCompletionPrompt, sanitizeCompletion } from "../buildCompletionPrompt"
import { getAutocompleteModels } from "../fetchModels"
import type { AutocompleteContext } from "../extractContext"

// C7.01 (2026-08-16): Autocompletado — tests de la lógica pura del área.

const ENV_KEYS = [
	"RENCODE_AUTOCOMPLETE_BASE_URL",
	"RENCODE_AUTOCOMPLETE_MODEL_ID",
	"RENCODE_AUTOCOMPLETE_API_KEY",
]

describe("resolveAutocompleteConfig", () => {
	beforeEach(() => {
		for (const key of ENV_KEYS) {
			delete process.env[key]
		}
	})

	it("defaults to disabled + local Ollama when nothing is saved", () => {
		const config = resolveAutocompleteConfig(undefined)
		expect(config.enabled).toBe(false)
		expect(config.baseUrl).toBe(DEFAULT_BASE_URL)
		expect(config.modelId).toBe(DEFAULT_MODEL_ID)
		expect(config.apiKey).toBe("ollama")
		expect(config.includeRecentMessages).toBe(false)
		expect(config.recentMessageCount).toBe(3)
		expect(config.recentMessageMaxChars).toBe(800)
	})

	it("applies saved values over defaults", () => {
		const config = resolveAutocompleteConfig({
			enabled: true,
			baseUrl: "https://llm.example.com/v1",
			apiKey: "secret",
			modelId: "qwen2.5-coder:7b",
			context: {
				includeRecentMessages: true,
				recentMessageCount: 5,
				recentMessageMaxChars: 1200,
			},
		})
		expect(config.enabled).toBe(true)
		expect(config.baseUrl).toBe("https://llm.example.com/v1")
		expect(config.apiKey).toBe("secret")
		expect(config.modelId).toBe("qwen2.5-coder:7b")
		expect(config.includeRecentMessages).toBe(true)
		expect(config.recentMessageCount).toBe(5)
		expect(config.recentMessageMaxChars).toBe(1200)
	})

	it("falls back to env vars when the saved value is empty", () => {
		process.env.RENCODE_AUTOCOMPLETE_MODEL_ID = "env-model"
		process.env.RENCODE_AUTOCOMPLETE_API_KEY = "env-key"
		const config = resolveAutocompleteConfig({
			enabled: true,
			modelId: "",
			apiKey: "   ",
		})
		expect(config.modelId).toBe("env-model")
		expect(config.apiKey).toBe("env-key")
	})

	it("normalizes a trailing slash on the saved base URL", () => {
		const config = resolveAutocompleteConfig({ enabled: true, baseUrl: "http://localhost:11434/v1/" })
		expect(config.baseUrl).toBe("http://localhost:11434/v1")
	})

	it("merges partial context over context defaults", () => {
		const config = resolveAutocompleteConfig({ context: { includeRecentMessages: true } })
		expect(config.includeRecentMessages).toBe(true)
		expect(config.recentMessageCount).toBe(3)
		expect(config.recentMessageMaxChars).toBe(800)
	})
})

describe("buildCompletionPrompt", () => {
	const baseCtx: AutocompleteContext = {
		filePath: "/workspace/src/foo.ts",
		language: "typescript",
		prefix: "const x = 1\nconst y = ",
		suffix: "2\n",
		prefixTruncated: false,
	}

	it("includes the cursor marker and file/language", () => {
		const prompt = buildCompletionPrompt(baseCtx)
		expect(prompt).toContain("<CURSOR>")
		expect(prompt).toContain("/workspace/src/foo.ts")
		expect(prompt).toContain("typescript")
		expect(prompt).toContain("const y = ")
	})

	it("places the cursor after the prefix (C7.02: sin suffix en el prompt — fuente de eco)", () => {
		const prompt = buildCompletionPrompt(baseCtx)
		const cursorIdx = prompt.indexOf("<CURSOR>")
		expect(prompt.slice(0, cursorIdx)).toContain("const y = ")
		// El suffix NO debe ir en el prompt (el instruct lo ecoaba); se usa solo en el sanitizer.
		expect(prompt).not.toContain("Code after the cursor")
		expect(prompt).not.toContain("for reference only")
	})

	it("notes truncation when the prefix was truncated", () => {
		const prompt = buildCompletionPrompt({ ...baseCtx, prefixTruncated: true })
		expect(prompt).toContain("truncado")
	})

	it("includes the recent messages block when provided", () => {
		const prompt = buildCompletionPrompt(baseCtx, "1. usa pnpm\n2. no uses npm")
		// El header del bloque lo añade AutocompleteService (buildRecentMessagesBlock).
		expect(prompt).toContain("1. usa pnpm")
		expect(prompt).toContain("2. no uses npm")
		expect(prompt).not.toContain("Recent user messages")
	})

	it("omits the recent messages block when null", () => {
		const prompt = buildCompletionPrompt(baseCtx, null)
		expect(prompt).not.toContain("Recent user messages")
	})
})

describe("sanitizeCompletion", () => {
	it("returns null for empty input", () => {
		expect(sanitizeCompletion("")).toBeNull()
		expect(sanitizeCompletion(undefined)).toBeNull()
	})

	it("returns null for the explicit no-completion marker", () => {
		expect(sanitizeCompletion("<NO_COMPLETION>")).toBeNull()
		expect(sanitizeCompletion("  <NO_COMPLETION>  ")).toBeNull()
	})

	it("trims whitespace", () => {
		expect(sanitizeCompletion("  \nconst z = 3\n  ")).toBe("const z = 3")
	})

	it("strips markdown fences the model added despite the rules", () => {
		expect(sanitizeCompletion("```typescript\nconst z = 3\n```")).toBe("const z = 3")
		expect(sanitizeCompletion("```\nconst z = 3\n```")).toBe("const z = 3")
	})

	it("returns the completion unchanged when it is already clean", () => {
		expect(sanitizeCompletion("const z = 3\nconsole.log(z)")).toBe("const z = 3\nconsole.log(z)")
	})

	it("returns null when only a fence was present", () => {
		expect(sanitizeCompletion("```")).toBeNull()
	})

	it("C7.02: detects refusals (texto de cortesía ≠ sugerencia)", () => {
		expect(sanitizeCompletion("Lo siento, pero no puedo completar eso.")).toBeNull()
		expect(sanitizeCompletion("I'm sorry, as an AI language model...")).toBeNull()
		expect(sanitizeCompletion("I cannot help with that.")).toBeNull()
	})

	it("C7.02: trims leading echo (el modelo re-statea el final del prefix)", () => {
		const prefix = "LLAMA_THREADS=4s\nLLAMA_THREADS_BATCH=8 # Esto permite que"
		// El modelo repite "LLAMA_THREADS=4s" antes de continuar → se recorta.
		const raw = "LLAMA_THREADS=4s\nLLAMA_THREADS_BATCH=8 # Esto permite que el batch crezca"
		expect(sanitizeCompletion(raw, prefix, "")).toBe("el batch crezca")
	})

	it("C7.02: trims trailing echo (el modelo re-tipea el suffix)", () => {
		const suffix = "\n    environment:\n      - TZ=America/Santiago"
		const raw = "-stopped\n    environment:\n      - TZ=America/Santiago"
		expect(sanitizeCompletion(raw, "restart: unless", suffix)).toBe("-stopped")
	})

	it("C7.02: returns null when the model reflects the prompt (prompt echo, 7B)", () => {
		// El 7B a veces "responde" restateando el prompt en vez de completar.
		const raw =
			"```markdown\n# Este documento debe ser\n```\n\n**Created Question**:\nYou are a code autocompletion engine. Complete the code at the cursor and continue it, concisely.\nLanguage: markdown\n\nCode before the cursor:\n*Documento maestro..."
		expect(sanitizeCompletion(raw, "prefix", "")).toBeNull()
	})

	it("C7.02: does not false-positive on single marker", () => {
		// Un solo marcador del prompt no es reflejo.
		expect(sanitizeCompletion("const cursor = 1", "const x", "")).toBe("const cursor = 1")
	})

	it("C7.02: short clean completions are not over-trimmed", () => {
		expect(sanitizeCompletion("-stopped", "restart: unless", "\n    environment:")).toBe("-stopped")
	})
})

describe("getAutocompleteModels", () => {
	const okJson = (payload: unknown) =>
		new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })

	beforeEach(() => {
		vi.unstubAllGlobals()
	})

	it("returns [] for an empty/whitespace base URL", async () => {
		const fetchMock = vi.fn()
		vi.stubGlobal("fetch", fetchMock)
		expect(await getAutocompleteModels("  ", "k")).toEqual([])
		expect(fetchMock).not.toHaveBeenCalled()
	})

	it("fetches {baseUrl}/models with the bearer key (OpenAI shape)", async () => {
		const fetchMock = vi.fn<typeof fetch>(async () => okJson({ data: [{ id: "b" }, { id: "a" }] }))
		vi.stubGlobal("fetch", fetchMock)

		const models = await getAutocompleteModels("http://host:8085/v1/", "sk-x")

		expect(models).toEqual(["a", "b"]) // dedupe + sort
		const [url, init] = fetchMock.mock.calls[0]
		expect(url).toBe("http://host:8085/v1/models")
		expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer sk-x")
	})

	it("supports the llama-server { models: [ { name } ] } shape", async () => {
		const fetchMock = vi.fn(async () => okJson({ models: [{ name: "ADA-NANO-1.5B" }] }))
		vi.stubGlobal("fetch", fetchMock)
		expect(await getAutocompleteModels("http://host:8085/v1", "k")).toEqual(["ADA-NANO-1.5B"])
	})

	it("dedupes ids across both shapes", async () => {
		const fetchMock = vi.fn(
			async () => okJson({ data: [{ id: "m1" }], models: [{ id: "m1" }, { name: "m2" }] }),
		)
		vi.stubGlobal("fetch", fetchMock)
		expect(await getAutocompleteModels("http://h", "k")).toEqual(["m1", "m2"])
	})

	it("returns [] on non-2xx", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("nope", { status: 401 })),
		)
		expect(await getAutocompleteModels("http://h", "k")).toEqual([])
	})

	it("returns [] when the request throws (server down)", async () => {
		vi.stubGlobal("fetch", vi.fn(async () => {
			throw new Error("connection refused")
		}))
		expect(await getAutocompleteModels("http://h", "k")).toEqual([])
	})
})
