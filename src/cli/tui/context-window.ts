/** context-window.ts — ventana de contexto del modelo y porcentaje usado (C35.08, 2026-12-23) */

import type { ProviderSettings } from "@ren-code/types"
import { buildApiHandler, type ApiHandler } from "../../api"
import { getModelMaxOutputTokens } from "../../shared/api"

export interface ContextWindow {
	total: number
	/** Lo que queda para la conversación: el total menos lo reservado para la respuesta. */
	available: number
}

/** La misma que usa el motor. Sin tarea abierta se consulta con la configuración. */
export function contextWindowOf(settings: ProviderSettings, api?: ApiHandler): ContextWindow {
	try {
		const { id, info } = (api ?? buildApiHandler(settings)).getModel()
		const total = info.contextWindow || 0
		const reserved = getModelMaxOutputTokens({ modelId: id, model: info, settings }) || 0
		return { total, available: total - Math.max(0, reserved) }
	} catch {
		return { total: 0, available: 0 }
	}
}

/** Mismo cálculo que «Ventana de contexto utilizada» en VS Code. */
export const contextPercent = (tokens: number, { available }: ContextWindow): number =>
	available > 0 ? Math.round((tokens / available) * 100) : 0

/** 128000 → "128k", 1048576 → "1M", 1500000 → "1.5M" */
export function formatWindow(n: number): string {
	if (n >= 999_500) return `${Number((n / 1_000_000).toFixed(1))}M`
	return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}
