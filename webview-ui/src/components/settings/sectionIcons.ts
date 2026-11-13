import {
	Brain,
	CheckCheck,
	FileText,
	Globe,
	Languages,
	DraftingCompass,
	FileDown,
	Gauge,
	GitBranch,
	GitCommitVertical,
	Network,
	Paintbrush,
	Palette,
	Server,
	Dna,
	SquareSlash,
	Terminal,
	TestTube,
	UsersRound,
	UserCog,
	Bell,
	Mic,
	MessageSquare,
	WandSparkles,
	ListChecks,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import type { SectionName } from "./SettingsView"

/**
 * (2026-10-26): Mapa único de iconos por sección de settings.
 *
 * Fuente de verdad compartida: lo usa el sidebar (SettingsView) Y el título de
 * cada pestaña (SectionHeader), de modo que el ícono del acento del header es
 * siempre el mismo que el del sidebar — sin duplicar el conocimiento.
 */
export const sectionIcons: Record<SectionName, LucideIcon> = {
	providers: Server,
	autocomplete: WandSparkles,
	modes: UserCog,
	personalization: Palette,
	skills: DraftingCompass,
	slashCommands: SquareSlash,
	rules: ListChecks,
	autoApprove: CheckCheck,
	mcp: Network,
	checkpoints: GitCommitVertical,
	notifications: Bell,
	voice: Mic,
	contextManagement: Brain,
	buildSummary: FileText,
	// C25.01 (2026-11-07): Agent Evolution (mejoras duraderas al system prompt)
	promptEvolution: Dna,
	terminal: Terminal,
	prompts: MessageSquare,
	worktrees: GitBranch,
	ui: Paintbrush,
	experimental: TestTube,
	assistance: UsersRound,
	about: FileDown,
	webSearch: Globe,
	language: Languages,
	// C22.02 (2026-10-29): Prefill monitor
	prefill: Gauge,
}

export default sectionIcons
