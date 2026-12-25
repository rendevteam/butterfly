// C35.08 (2026-12-23): contexto en la barra de estado.

import { contextPercent, contextWindowOf, formatWindow } from "../tui/context-window"

const settings = (maxTokens: number | null, contextWindow = 100_000) =>
	({
		apiProvider: "openai",
		openAiBaseUrl: "http://127.0.0.1:1/v1",
		openAiApiKey: "x",
		openAiModelId: "m",
		openAiCustomModelInfo: { maxTokens, contextWindow, supportsPromptCache: false },
	}) as never

describe("ventana de contexto", () => {
	it("sale del modelo configurado; sin límite de salida, el motor reserva 8192", () => {
		expect(contextWindowOf(settings(null))).toEqual({ total: 100_000, available: 91_808 })
	})

	it("descuenta lo reservado para la respuesta; -1 es sin límite", () => {
		expect(contextWindowOf(settings(20_000)).available).toBe(80_000)
		expect(contextWindowOf(settings(-1)).available).toBe(100_000)
	})

	it("calcula el porcentaje como VS Code", () => {
		expect(contextPercent(40_000, { total: 100_000, available: 80_000 })).toBe(50)
		expect(contextPercent(10, { total: 0, available: 0 })).toBe(0)
	})

	it("abrevia el total", () => {
		expect([512, 8192, 128_000, 999_999, 1_048_576, 1_500_000].map(formatWindow)).toEqual(["512", "8k", "128k", "1M", "1M", "1.5M"])
	})
})
