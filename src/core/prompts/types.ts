/**
 * Settings passed to system prompt generation functions
 */
export interface SystemPromptSettings {
	todoListEnabled: boolean
	useAgentRules: boolean
	/** When true, recursively discover and load .rencode/rules from subdirectories */
	enableSubfolderRules?: boolean
	newTaskRequireTodos: boolean
	/** When true, model should hide vendor/company identity in responses */
	isStealthModel?: boolean
	/**
	 * C9.02 (2026-08-18): Personalized agent display name, injected into the
	 * role definition template (`{{agentName}}`). Falls back to the default
	 * ("Ren") when unset. See ciclo9/c9.02-personalization.md.
	 */
	agentName?: string
	/**
	 * C16.01 (2026-10-24): When true, the system prompt includes the "SYSTEM MESSAGES"
	 * section that declares the policy for <sysmsg> context-budget tags.
	 */
	contextBudgetEnabled?: boolean
	/**
	 * C17.01 (2026-10-25): When true, the system prompt's "SYSTEM MESSAGES" section
	 * also declares the policy for <sysmsg type="assistance_result"> tags.
	 */
	assistanceEnabled?: boolean
	/**
	 * C20.01 (2026-10-27): When true, the system prompt includes the "RESUMEN DINAMICO"
	 * section that declares the build_summary capability and write/no-write policy.
	 */
	buildSummaryEnabled?: boolean
}
