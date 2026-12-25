// C27.01 (2026-11-11): Modo Lite — catálogo exhaustivo de secciones avanzadas.
//
// Módulo canónico: fuente única de (a) el registro exhaustivo de
// `SectionName`, (b) el catálogo `SECTION_ADVANCED_CATALOG` y (c) la
// derivación de visibilidad efectiva. Lo consumen:
//   - el sidebar (SettingsView) → filtro
//   - el egress (SectionVisibilityControl) → popover
//   - el contexto (ExtensionStateContext) → 3 acciones de visibilidad
//
// El `Record<SectionName, boolean>` es exhaustivo: TypeScript falla en
// build si falta declarar una `SectionName` (mismo mecanismo que
// `sectionIcons: Record<SectionName, LucideIcon>`).

/**
 * C27.01 (2026-11-11): Registro exhaustivo de secciones (fuente canónica).
 * Re-exportado desde SettingsView.tsx para compatibilidad.
 */
export const sectionNames = [
	"providers",
	// C7.01 (2026-08-16): Autocompletado — tras "Proveedores" (decisión del usuario)
	"autocomplete",
	"autoApprove",
	"slashCommands",
	"skills",
	"rules",
	"checkpoints",
	"notifications",
	// Voz (2026-10-11): entrada por voz vía Whisper
	"voice",
	"contextManagement",
	// C20.01 (2026-10-27): Resumen Dinámico (build_summary)
	"buildSummary",
	// C25.01 (2026-11-07): Agent Evolution (mejoras duraderas al system prompt)
	"promptEvolution",
	"terminal",
	"modes",
	// C9.02 (2026-08-18): Personalización — tras "Modos" (decisión del usuario)
	"personalization",
	"mcp",
	"worktrees",
	"prompts",
	"ui",
	"experimental",
	// Búsqueda Web (2026-10-10): motor SearXNG configurable
	"webSearch",
	// C17.01 (2026-10-25): Asistencia en paralelo
	"assistance",
	// C22.02 (2026-10-29): Prefill monitor
	"prefill",
	"language",
	"about",
] as const

export type SectionName = (typeof sectionNames)[number]

/**
 * C27.01 (2026-11-11): Catálogo exhaustivo — cada `SectionName` declara si es
 * avanzada (boolean). `true` = avanzada (oculta por defecto en modo lite);
 * `false` = esencial (visible por defecto).
 *
 * Criterio (defensible): una sección se cataloga como avanzada si su
 * contenido requiere conocimiento técnico específico (MCP, prefill,
 * contexto, asistencia en paralelo, etc.) o sea opcional (autocompletado,
 * voz, terminal, worktrees, MCP, checkpoints, prompts de barra, skills,
 * reglas, experimental).
 */
export const SECTION_ADVANCED_CATALOG: Record<SectionName, boolean> = {
	providers: false,
	autocomplete: true,
	autoApprove: false,
	slashCommands: true,
	skills: true,
	rules: true,
	checkpoints: true,
	notifications: false,
	voice: true,
	contextManagement: true,
	buildSummary: true,
	promptEvolution: true,
	terminal: true,
	modes: true,
	personalization: false,
	mcp: true,
	worktrees: true,
	prompts: true,
	ui: false,
	experimental: true,
	webSearch: true,
	assistance: true,
	prefill: true,
	language: false,
	about: false,
}
