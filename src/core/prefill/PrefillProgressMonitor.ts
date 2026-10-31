/**
 * C22.01 (2026-10-28): PrefillProgressMonitor
 * C22.02 (2026-10-29): Migrado a modo HTTP — consume el servicio prefill-monitor.
 *
 * El monitor hace polling HTTP al servicio `prefill-monitor` (Python/Docker en
 * /opt/production/prefill-monitor) que expone el estado del prefill del
 * llama-server como JSON.
 *
 * Flujo:
 *   1. Cada `pollMs`, GET `{url}/` con `Authorization: Bearer {apiKey}`
 *      → JSON `{ active, progress, percent, tokens?, tokensPerSecond?, slot?, ts }`
 *   2. Deduplica: sólo emite cuando (active+percent) cambia.
 *   3. Si el servicio no responde (timeout/error/401) → emite `active: false`.
 *   4. Degrada graciosamente: sin URL → no-op.
 */
import type { PrefillProgress } from "@ren-code/types"

export interface PrefillMonitorOptions {
	/** URL base del servicio prefill-monitor (ej: https://prefill.rendev.cl). */
	url: string
	/** API key para autenticación (Bearer token). Opcional. */
	apiKey?: string
	/** Callback con el estado parseado (ya deduplicado). */
	onProgress: (state: PrefillProgress) => void
	/** Intervalo de polling en ms (default 500). */
	pollMs?: number
	/** Timeout de la request HTTP en ms (default 3000). */
	timeoutMs?: number
}

export class PrefillProgressMonitor {
	private readonly url: string
	private readonly apiKey: string | undefined
	private readonly onProgress: (state: PrefillProgress) => void
	private readonly pollMs: number
	private readonly timeoutMs: number
	private timer: NodeJS.Timeout | undefined
	private lastKey = ""
	private stopped = false

	constructor(options: PrefillMonitorOptions) {
		this.url = options.url.replace(/\/+$/, "")
		this.apiKey = options.apiKey
		this.onProgress = options.onProgress
		this.pollMs = options.pollMs ?? 500
		this.timeoutMs = options.timeoutMs ?? 3000
	}

	get isRunning(): boolean {
		return this.timer !== undefined
	}

	/**
	 * Arranca el polling (idempotente). Emite un estado inicial `active:false`.
	 */
	start(): void {
		if (this.timer) {
			return
		}
		this.stopped = false
		this.lastKey = ""
		this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() })
		this.tick().catch(() => this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() }))
		this.timer = setInterval(() => {
			this.tick().catch(() => this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() }))
		}, this.pollMs)
	}

	/**
	 * Detiene el polling (idempotente) y emite un estado final `active:false`.
	 */
	stop(): void {
		if (this.timer) {
			clearInterval(this.timer)
			this.timer = undefined
		}
		this.stopped = true
		this.lastKey = ""
		this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() })
	}

	/**
	 * Emite el estado al callback, pero sólo si la firma (active+percent) cambió.
	 */
	private emit(state: PrefillProgress): void {
		if (this.stopped) {
			return
		}
		const key = `${state.active}-${state.percent}`
		if (key === this.lastKey) {
			return
		}
		this.lastKey = key
		this.onProgress(state)
	}

	private async tick(): Promise<void> {
		try {
			const controller = new AbortController()
			const timeout = setTimeout(() => controller.abort(), this.timeoutMs)

			const headers: Record<string, string> = { Accept: "application/json" }
			if (this.apiKey) {
				headers["Authorization"] = `Bearer ${this.apiKey}`
			}

			const res = await fetch(`${this.url}/`, {
				signal: controller.signal,
				headers,
			})

			clearTimeout(timeout)

			if (!res.ok) {
				this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() })
				return
			}

			const data = (await res.json()) as {
				active: boolean
				progress: number
				percent: number
				tokens?: number
				tokensPerSecond?: number
				slot?: number
				ts?: number
				// C23.01 (2026-10-29): TPS persistentes del último task completado
				prefillTps?: number
				inferenceTps?: number
			}

			this.emit({
				active: data.active,
				progress: data.progress,
				percent: data.percent,
				tokens: data.tokens,
				tokensPerSecond: data.tokensPerSecond,
				slot: data.slot,
				ts: data.ts ?? Date.now(),
				prefillTps: data.prefillTps,
				inferenceTps: data.inferenceTps,
			})
		} catch {
			// Servicio no disponible / timeout / 401 → inactivo (degradación elegante).
			this.emit({ active: false, progress: 0, percent: 0, ts: Date.now() })
		}
	}
}
