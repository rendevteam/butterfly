/**
 * identity.ts — Identidad del agente en el CLI (C33.01, 2026-12-23)
 *
 * Misma paleta que la extensión (AgentNamingStep / AgentIcon / index.css):
 *   - 12 iconos (slugs Lucide) → emoji equivalente para la terminal.
 *   - 9 colores del hilo conductor → hex del tema OSCURO de la extensión.
 * Un solo lugar: la TUI, el wizard y el renderer plano leen de aquí.
 */

import { DEFAULT_AGENT, getConfig } from "../config"

export const AGENT_ICONS = [
	{ slug: "bot", emoji: "🤖" },
	{ slug: "cpu", emoji: "🔲" },
	{ slug: "zap", emoji: "⚡" },
	{ slug: "brain", emoji: "🧠" },
	{ slug: "rocket", emoji: "🚀" },
	{ slug: "target", emoji: "🎯" },
	{ slug: "wrench", emoji: "🔧" },
	{ slug: "sparkles", emoji: "✨" },
	{ slug: "star", emoji: "⭐" },
	{ slug: "code", emoji: "💻" },
	{ slug: "globe", emoji: "🌐" },
	{ slug: "terminal", emoji: "📟" },
] as const

/** Hex del tema oscuro (--rencode-chatrow-accent en dark) + etiqueta ES. */
export const AGENT_COLORS = [
	{ slug: "navy", hex: "#7d97f5", label: "Azul" },
	{ slug: "mint", hex: "#2fe0b5", label: "Menta" },
	{ slug: "cyan", hex: "#1fc0b6", label: "Cian" },
	{ slug: "coral", hex: "#f06292", label: "Coral" },
	{ slug: "amber", hex: "#f59e0b", label: "Ámbar" },
	{ slug: "neutral", hex: "#9ca3af", label: "Neutral" },
	{ slug: "steel", hex: "#7ba3d4", label: "Acero" },
	{ slug: "plum", hex: "#a78bfa", label: "Ciruela" },
	{ slug: "slate", hex: "#94a3b8", label: "Pizarra" },
] as const

export const AGENT_NAME_MAX = 24

export function iconEmoji(slug?: string): string {
	return (AGENT_ICONS.find((i) => i.slug === slug) ?? AGENT_ICONS[0]).emoji
}

export function colorHex(slug?: string): string {
	return (AGENT_COLORS.find((c) => c.slug === slug) ?? AGENT_COLORS[0]).hex
}

export interface Identity {
	name: string
	emoji: string
	/** Hex del acento (hilo conductor, prompt, barra de estado). */
	accent: string
}

export function identityFrom(agent: { name?: string; icon?: string; color?: string }): Identity {
	return {
		name: agent.name?.trim() || DEFAULT_AGENT.name,
		emoji: iconEmoji(agent.icon),
		accent: colorHex(agent.color),
	}
}

/** Identidad vigente (settings.json + env). */
export function currentIdentity(): Identity {
	return identityFrom(getConfig().agent)
}
