import https from "https"
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"

interface SearchWebParams {
	query: string
	engines?: string | null
	limit?: number | null
}

const SEARXNG_URL = "https://searxng.rendev.cl" //El usuario debe ser capaz de modificar esta URL desde el frontend y guardarse. En caso de que desee usar otro motor; sin embargo, se sugerirá.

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

function fetchSearXNG(query: string, engines?: string | null, limit?: number | null): Promise<SearXNGResponse> {
	return new Promise((resolve, reject) => {
		const params = new URLSearchParams({ q: query, format: "json" })
		if (engines) params.set("engines", engines)
		if (limit) params.set("categories", "general")

		const url = `${SEARXNG_URL}/search?${params.toString()}`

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
			const response = await fetchSearXNG(query, engines, limit)
			const results = response.results

			if (results.length === 0) {
				pushToolResult(`No search results found for "${query}".`)
				return
			}

			const formatted = results.slice(0, limit ?? 10).map((r, i) => formatResult(i + 1, r)).join("\n\n")

			const result = `Search results for "${query}" (${results.length} results found, showing ${Math.min(results.length, limit ?? 10)}):\n\n${formatted}`

			pushToolResult(result)
		} catch (error) {
			task.didToolFailInCurrentTurn = true
			pushToolResult(formatResponse.toolError(`Search failed: ${error.message}`))
		}
	}
}

export const searchWebTool = new SearchWebTool()
