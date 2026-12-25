// C20.01 (2026-10-27): Dynamic Summary — system prompt section.
// Injected only when build_summary is enabled. Static text (no filename, no %),
// so it never invalidates the prompt cache (same rule as C16 context-budget).
// The per-turn write/no-write heuristic lives in the tool description; this
// section just makes the capability + policy visible in the system prompt.
export function getBuildSummarySection(): string {
	return `====
RESUMEN DINAMICO
====
You have the build_summary tool. Call it when something happens that resuming this task later would require: decisions and their reasons, rules or constraints the user imposes, bugs found (root cause + fix), concrete values (paths, ports, IDs), or scope/direction changes. Do NOT call it for greetings, empty confirmations, or routine tool steps. It APPENDS to a continuity artifact; you never read it back during the session, and corrections are added as a new line, never rewritten.`
}
