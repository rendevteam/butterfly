import https from "https"
import { DEFAULT_SEARXNG_URL } from "@ren-code/types"
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"

interface SearchWebParams {
	query: string
	engines?: string | null
	limit?: number | null
}

// Búsqueda Web (2026-10-10): el motor SearXNG ya es configurable vía searxngUrl.
// DEFAULT_SEARXNG_URL es el fallback cuando el usuario no configura nada.

interface SearXNGResult {
	url: string
	title: string
	content: string
	engine: string
	publishedDate?: string | null
	score?: number
}

interface SearXNGResponse {
	query: string
	results: SearXNGResult[]
}

// C4.03 (2026-08-12): Visual results panel - UI-only structure (not sent to model)
interface SearchResultUI {
	title: string
	domain: string
	snippet: string
	engine: string
	url: string
}

function fetchSearXNG(
	query: string,
	engines?: string | null,
	limit?: number | null,
	searxngUrl?: string,
): Promise<SearXNGResponse> {
	return new Promise((resolve, reject) => {
		const params = new URLSearchParams({ q: query, format: "json" })
		if (engines) params.set("engines", engines)
		// C4.03 fix: was incorrectly setting "categories" instead of "limit"
		if (limit) params.set("limit", String(limit))

		// Búsqueda Web (2026-10-10): usar el endpoint configurado (o el default),
		// normalizando la barra final para evitar "//search".
		const base = (searxngUrl ?? "").trim().replace(/\/+$/, "") || DEFAULT_SEARXNG_URL
		const url = `${base}/search?${params.toString()}`

		https.get(url, { timeout: 10000 }, (res) => {
			let data = ""
			res.on("data", (chunk) => (data += chunk))
			res.on("end", () => {
				try {
					const parsed = JSON.parse(data) as SearXNGResponse
					// Apply limit if specified
					if (limit && parsed.results.length > limit) {
						parsed.results = parsed.results.slice(0, limit)
					}
					resolve(parsed)
				} catch (e) {
					reject(new Error(`Failed to parse SearXNG response: ${e.message}`))
				}
			})
		}).on("error", (e) => {
			reject(new Error(`SearXNG request failed: ${e.message}`))
		}).on("timeout", () => {
			reject(new Error("SearXNG request timed out (10s)"))
		})
	})
}

function formatResult(index: number, result: SearXNGResult): string {
	const domain = result.url.split("/")[2]?.replace("www.", "") || result.url
	const snippet = result.content?.trim() || ""
	return `${index}. ${result.title} [${domain}]\n   [${result.engine}] ${snippet}`
}

export class SearchWebTool extends BaseTool<"search_web"> {
	readonly name = "search_web" as const

	async execute(params: SearchWebParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { askApproval, handleError, pushToolResult } = callbacks
		const { query, engines, limit } = params

		if (!query) {
			task.consecutiveMistakeCount++
			task.recordToolError("search_web")
			pushToolResult(await task.sayAndCreateMissingParamError("search_web", "query"))
			return
		}

		task.consecutiveMistakeCount = 0

		// Feedback visual
		const sharedMessageProps = {
			tool: "searchWeb",
			query: query,
		}
		const didApprove = await askApproval("tool", JSON.stringify(sharedMessageProps))
		if (!didApprove) {
			pushToolResult(formatResponse.toolDenied())
			return
		}

		try {
			// Búsqueda Web (2026-10-10): leer el endpoint SearXNG configurable.
			const state = await task.providerRef.deref()?.getState()
			const searxngUrl = (state?.searxngUrl ?? "").trim() || DEFAULT_SEARXNG_URL
			const response = await fetchSearXNG(query, engines, limit, searxngUrl)
			const results = response.results

			if (results.length === 0) {
				pushToolResult(`No search results found for "${query}".`)
				return
			}

			const displayResults = results.slice(0, limit ?? 10)
			const formatted = displayResults.map((r, i) => formatResult(i + 1, r)).join("\n\n")
	
			const result = `Search results for "${query}" (${results.length} results found, showing ${Math.min(results.length, limit ?? 10)}):\n\n${formatted}`
	
			// C4.03 (2026-08-12): Send visual results to UI only (not to model, zero token overhead)
			const uiResults: SearchResultUI[] = displayResults.map(r => ({
				title: r.title,
				domain: r.url.split("/")[2]?.replace("www.", "") || r.url,
				snippet: r.content?.trim() || "",
				engine: r.engine,
				url: r.url,
			}))
			await task.say(
				"search_web_result",
				JSON.stringify({ query, results: uiResults })
			)
	
			pushToolResult(result)
		} catch (error) {
			task.didToolFailInCurrentTurn = true
			pushToolResult(formatResponse.toolError(`Search failed: ${error.message}`))
		}
	}
}

export const searchWebTool = new SearchWebTool()
