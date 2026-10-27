import React from "react"
import {
	Bot,
	Cpu,
	Zap,
	Brain,
	Rocket,
	Target,
	Wrench,
	Sparkles,
	Star,
	Code,
	Globe,
	Terminal,
	type LucideIcon,
} from "lucide-react"

/** C19.02 (2026-10-26): Paleta de iconos Lucide para personalización del agente. */
export const AGENT_ICON_PALETTE = [
	"bot",
	"cpu",
	"zap",
	"brain",
	"rocket",
	"target",
	"wrench",
	"sparkles",
	"star",
	"code",
	"globe",
	"terminal",
] as const

export type AgentIconName = (typeof AGENT_ICON_PALETTE)[number]

const ICON_MAP: Record<string, LucideIcon> = {
	bot: Bot,
	cpu: Cpu,
	zap: Zap,
	brain: Brain,
	rocket: Rocket,
	target: Target,
	wrench: Wrench,
	sparkles: Sparkles,
	star: Star,
	code: Code,
	globe: Globe,
	terminal: Terminal,
}

interface AgentIconProps {
	/** Lucide icon slug (lowercase). Falls back to "bot". */
	name?: string | null
	className?: string
	"aria-label"?: string
	strokeWidth?: number
	style?: React.CSSProperties
}

/**
 * C19.02 (2026-10-26): Resuelve un nombre de icono Lucide a su componente.
 * Reemplaza el antiguo sistema de emojis del agente.
 */
export const AgentIcon: React.FC<AgentIconProps> = ({ name, className, "aria-label": ariaLabel, strokeWidth, style }) => {
	const Icon = ICON_MAP[name ?? ""] ?? Bot
	return <Icon className={className} aria-label={ariaLabel} strokeWidth={strokeWidth} style={style} />
}

export default AgentIcon
