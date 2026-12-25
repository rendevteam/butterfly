// C16.01 (2026-10-24): Context Budget Awareness — tipos y constantes

/**
 * Niveles de presupuesto de contexto.
 * - "init": one-shot informativo tras el primer intercambio
 * - "mid": 50% — re-armable post-condense
 * - "high": 75% — re-armable post-condense
 */
export type ContextBudgetLevel = "init" | "mid" | "high"

/**
 * Configuración del presupuesto de contexto en GlobalSettings.
 * Los templates son personalizables por el usuario.
 * Variables disponibles en templates: {tokens}, {window}, {percent}, {remaining}
 */
export interface ContextBudgetConfig {
	/** Master toggle — desactiva todo el sistema */
	enabled: boolean
	/** Disparar notificación de presupuesto total (tras 1er mensaje) */
	init: boolean
	/** Disparar notificación al 50% */
	mid: boolean
	/** Disparar notificación al 75% */
	high: boolean
	/** Template del mensaje init (undefined → usa default) */
	initMessage?: string
	/** Template del mensaje mid (undefined → usa default) */
	midMessage?: string
	/** Template del mensaje high (undefined → usa default) */
	highMessage?: string
}

export const DEFAULT_CONTEXT_BUDGET: ContextBudgetConfig = {
	enabled: true,
	init: true,
	mid: true,
	high: true,
	initMessage: "Budget: {window} tokens available (0% used). Track this as your working budget.",
	midMessage: "Usage: {percent}% ({tokens} / {window} tokens). Remaining: {remaining}.",
	highMessage:
		"Usage: {percent}% ({tokens} / {window} tokens). Remaining: {remaining}. Prioritize completing pending tasks. Suggest context condensation to the user (do not execute it yourself). If many tasks remain, use ask_followup_question with options: (a) document progress for a new session, (b) prioritize completion of critical items, (c) pause and leave work as-is, (d) a context-appropriate option based on the current task.",
}

/** Umbrales fijos (hardcodeado v1 — C16.04 los hace configurables) */
export const CONTEXT_BUDGET_THRESHOLDS = {
	mid: 0.5,
	high: 0.75,
} as const
