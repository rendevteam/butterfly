// C6.01 (2026-08-15): fetch_url native tool — fetch a URL and return its content as clean markdown
import https from "https"
import { BaseTool, ToolCallbacks } from "./BaseTool"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"

interface FetchUrlParams {
	url: string
	format?: string | null
	maxChars?: number | null
}

const JINA_READER_URL = "https://r.jina.ai"
const DEFAULT_MAX_CHARS = 5000
const MIN_MAX_CHARS = 5000
const MAX_MAX_CHARS = 20000
// C6.01 microiteración 4 (2026-08-15): 10s fail-fast — con la detección de URLs muertas y el
// límite de 3 fetches por tema, un timeout corto deja al modelo probar URLs alternativas en
// vez de esperar 15s por una URL que probablemente está muerta. 10s da 2x de margen sobre la
// página más pesada medida (AccuWeather: 4.28s vía Jina).
const TIMEOUT_MS = 10000

function clampMaxChars(value: number | null | undefined): number {
	if (value === null || value === undefined) return DEFAULT_MAX_CHARS
	return Math.min(Math.max(value, MIN_MAX_CHARS), MAX_MAX_CHARS)
}

/**
 * Fetch a URL via Jina Reader (https://r.jina.ai/{url}).
 * Jina renders JavaScript and returns clean markdown — no HTML noise.
 * No API key required (rate limit: 20 requests/min per IP).
 */
function fetchViaJinaReader(url: string, format: string | null | undefined): Promise<string> {
	return new Promise((resolve, reject) => {
		const target = `${JINA_READER_URL}/${url}`
		const options: https.RequestOptions = {
			timeout: TIMEOUT_MS,
			headers: {
				"X-Timeout": String(TIMEOUT_MS / 1000),
				"x-respond-with": format === "text" ? "text" : "markdown",
			},
		}

		const request = https.get(target, options, (res) => {
			let data = ""
			res.on("data", (chunk) => (data += chunk))
			res.on("end", () => {
				const status = res.statusCode ?? 0
				if (status === 429) {
					reject(new Error("RATE_LIMIT"))
					return
				}
				if (status >= 400) {
					reject(new Error(`HTTP ${status}`))
					return
				}
				resolve(data)
			})
		})

		request.on("error", (e) => {
			reject(new Error(`Jina Reader request failed: ${e.message}`))
		})
		request.on("timeout", () => {
			request.destroy()
			reject(new Error(`Jina Reader request timed out (${TIMEOUT_MS / 1000}s)`))
		})
	})
}

export class FetchUrlTool extends BaseTool<"fetch_url"> {
	readonly name = "fetch_url" as const

	async execute(params: FetchUrlParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { askApproval, pushToolResult } = callbacks
		const { url, format, maxChars } = params

		if (!url) {
			task.consecutiveMistakeCount++
			task.recordToolError("fetch_url")
			pushToolResult(await task.sayAndCreateMissingParamError("fetch_url", "url"))
			return
		}

		if (!/^https:\/\//i.test(url) || /\s/.test(url)) {
			task.consecutiveMistakeCount++
			task.recordToolError("fetch_url")
			pushToolResult(
				formatResponse.toolError(`Invalid URL: "${url}". The url parameter must be a full https:// URL without spaces.`),
			)
			return
		}

		task.consecutiveMistakeCount = 0

		// Feedback visual (required — without askApproval the tool runs silently)
		const sharedMessageProps = {
			tool: "fetchUrl",
			url: url,
		}
		const didApprove = await askApproval("tool", JSON.stringify(sharedMessageProps))
		if (!didApprove) {
			pushToolResult(formatResponse.toolDenied())
			return
		}

		try {
			const content = await fetchViaJinaReader(url, format)
			const limit = clampMaxChars(maxChars)
			const totalChars = content.length

			// C6.01 microiteración 3 (2026-08-15): Jina returns HTTP 200 even when the target
			// URL is dead (404, 403, ...), wrapping the error page in a "Warning:" header line.
			// Detect it and surface a real error so the model tries another URL instead of
			// reading the site's cookie/404 page as if it were content.
			const targetErrorMatch = content.match(/Warning: Target URL returned error (\d+): (.+)/)
			if (targetErrorMatch) {
				const targetStatus = targetErrorMatch[1]
				const targetReason = targetErrorMatch[2].trim()
				throw new Error(`TARGET_ERROR ${targetStatus} ${targetReason}`)
			}

			if (totalChars === 0) {
				pushToolResult(
					`The URL "${url}" returned no content. The page may be empty, blocked, or unreachable. Use search_web to find the information elsewhere.`,
				)
				return
			}

			let output = content
			if (totalChars > limit) {
				// C6.01 microiteración 5 (2026-08-15): no suggest re-fetching at the hard cap —
				// that instruction is impossible and loops a dumb model into identical re-fetches.
				const truncationNote =
					limit >= MAX_MAX_CHARS
						? `[... truncated: showing ${limit} of ${totalChars} characters (maximum for fetch_url). The remaining content is not available via this tool — answer from what was retrieved, or try a more specific URL / different source.]`
						: `[... truncated: showing ${limit} of ${totalChars} characters. Re-fetch with a higher maxChars (max ${MAX_MAX_CHARS}) if the missing part matters.]`
				output = content.slice(0, limit) + `\n\n${truncationNote}`
			}

			pushToolResult(`Content of ${url} (${totalChars} chars):\n\n${output}`)
		} catch (error) {
			task.didToolFailInCurrentTurn = true
			const message = error instanceof Error ? error.message : String(error)
			if (message === "RATE_LIMIT") {
				pushToolResult(
					formatResponse.toolError(
						`Fetch failed: Jina Reader rate limit reached (20 requests/min without API key). Use search_web to find the information instead.`,
					),
				)
			} else if (message.startsWith("TARGET_ERROR")) {
				const detail = message.replace("TARGET_ERROR", "").trim()
				pushToolResult(
					formatResponse.toolError(
						`The URL is dead: the server returned ${detail}. Do not retry this URL — fetch a different URL from the search results, or use search_web to find the information elsewhere.`,
					),
				)
			} else {
				pushToolResult(
					formatResponse.toolError(`Fetch failed for ${url}: ${message}. Use search_web to find the information elsewhere.`),
				)
			}
		}
	}
}

export const fetchUrlTool = new FetchUrlTool()
