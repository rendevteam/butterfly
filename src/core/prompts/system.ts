import * as vscode from "vscode"

import {
	DEFAULT_AGENT_NAME,
	type ModeConfig,
	type PromptComponent,
	type CustomModePrompts,
	type TodoItem,
} from "@ren-code/types"

import { Mode, modes, defaultModeSlug, getModeBySlug, getGroupName, getModeSelection } from "../../shared/modes"
import { DiffStrategy } from "../../shared/tools"
import { formatLanguage } from "../../shared/language"
import { isEmpty } from "../../utils/object"

import { McpHub } from "../../services/mcp/McpHub"
import { CodeIndexManager } from "../../services/code-index/manager"
import { SkillsManager } from "../../services/skills/SkillsManager"

import type { SystemPromptSettings } from "./types"
import {
	getRulesSection,
	getSystemInfoSection,
	getObjectiveSection,
	getSharedToolUseSection,
	getToolUseGuidelinesSection,
	getCapabilitiesSection,
	getModesSection,
	addCustomInstructions,
	markdownFormattingSection,
	getSkillsSection,
	getSystemMessagesSection,
	getBuildSummarySection,
	// C25.01 (2026-11-07): Agent Evolution
	getPromptEvolutionSection,
} from "./sections"

// Helper function to get prompt component, filtering out empty objects
export function getPromptComponent(
	customModePrompts: CustomModePrompts | undefined,
	mode: string,
): PromptComponent | undefined {
	const component = customModePrompts?.[mode]
	// Return undefined if component is empty
	if (isEmpty(component)) {
		return undefined
	}
	return component
}

async function generatePrompt(
	context: vscode.ExtensionContext,
	cwd: string,
	supportsComputerUse: boolean,
	mode: Mode,
	mcpHub?: McpHub,
	diffStrategy?: DiffStrategy,
	promptComponent?: PromptComponent,
	customModeConfigs?: ModeConfig[],
	globalCustomInstructions?: string,
	experiments?: Record<string, boolean>,
	language?: string,
	rooIgnoreInstructions?: string,
	settings?: SystemPromptSettings,
	todoList?: TodoItem[],
	modelId?: string,
	skillsManager?: SkillsManager,
): Promise<string> {
	if (!context) {
		throw new Error("Extension context is required for generating system prompt")
	}

	// Get the full mode config to ensure we have the role definition (used for groups, etc.)
	const modeConfig = getModeBySlug(mode, customModeConfigs) || modes.find((m) => m.slug === mode) || modes[0]
	const { roleDefinition, baseInstructions } = getModeSelection(mode, promptComponent, customModeConfigs)

	// C9.02 (2026-08-18): Resolve the personalized agent name in the role definition.
	// Only the *default* role definition carries the `{{agentName}}` template; a
	// user-customized roleDefinition (customModePrompts) is used verbatim.
	const resolvedRoleDefinition = roleDefinition.replace(
		/\{\{agentName\}\}/g,
		(settings?.agentName?.trim() || DEFAULT_AGENT_NAME) as string,
	)

	// Check if MCP functionality should be included
	const hasMcpGroup = modeConfig.groups.some((groupEntry) => getGroupName(groupEntry) === "mcp")
	const allowedMcpServers = modeConfig.allowedMcpServers

	// Hoist the allowlist Set once (matches the sibling call sites, e.g. mcp_server.ts) instead
	// of constructing a new Set on every `.filter` iteration.
	const allowSet = allowedMcpServers ? new Set(allowedMcpServers) : undefined

	let hasMcpServers = false
	if (mcpHub) {
		const servers = allowSet ? mcpHub.getServers().filter((s) => allowSet.has(s.name)) : mcpHub.getServers()
		hasMcpServers = servers.length > 0
	}
	const shouldIncludeMcp = hasMcpGroup && hasMcpServers

	const codeIndexManager = CodeIndexManager.getInstance(context, cwd)

	// Tool calling is native-only.
	const effectiveProtocol = "native"

	const [modesSection, skillsSection] = await Promise.all([
		getModesSection(context),
		getSkillsSection(skillsManager, mode as string),
	])

	// Tools catalog is not included in the system prompt.
	const toolsCatalog = ""

	// Iteration C3.02 (2026-08-08): Reorder system prompt — behavior before identity.
	// CORE RULES first (agent behavior), then formatting, capabilities, tool guidelines,
	// system info, objective, skills, modes. Role definition is secondary (near end).
	// C16.01 (2026-10-24): Context Budget Awareness — include the SYSTEM MESSAGES policy
	// section only when the user has enabled context budget notifications.
	// C16.01/C17.01: The SYSTEM MESSAGES section is shown when either context-budget
	// or parallel-assistance notifications are enabled.
	const systemMessagesSection = getSystemMessagesSection({
		contextBudget: settings?.contextBudgetEnabled ?? false,
		assistance: settings?.assistanceEnabled ?? false,
	})
	const contextBudgetSection = systemMessagesSection ? `\n${systemMessagesSection}\n` : ""
	// C20.01 (2026-10-27): Dynamic Summary — declare the build_summary capability when enabled.
	const buildSummarySection = settings?.buildSummaryEnabled
		? `\n${getBuildSummarySection()}\n`
		: ""
	// C25.01 (2026-11-07): Agent Evolution — render user-approved durable directives.
	// Empty string when no entries, so it inlines cleanly without branching (same as buildSummary).
	const promptEvolutionSection = settings?.promptEvolutionEnabled
		? `\n${getPromptEvolutionSection({
				entries: settings?.promptEvolutionEntries ?? [],
				maxTokens: settings?.promptEvolutionMaxTokens ?? 2000,
			})}\n`
		: ""

	const basePrompt = `${getRulesSection(cwd, settings)}

${markdownFormattingSection()}
${
	// Forward the hub only when the mode actually exposes the MCP group, and pass the per-mode
	// allowlist through so the capabilities section filters servers using the SAME convention as
	// the tool-listing layer (a single source of truth for which servers are visible). This keeps
	// the capability text consistent with the tools exposed in mixed cases (e.g. one allowed +
	// one disallowed server), preventing the section from advertising MCP based on a disallowed
	// server. `shouldIncludeMcp` is still used to short-circuit when no allowed server exists.
	getCapabilitiesSection(cwd, hasMcpGroup ? mcpHub : undefined, allowedMcpServers)
}
${getToolUseGuidelinesSection()}
${contextBudgetSection}
${buildSummarySection}
${promptEvolutionSection}
${getSystemInfoSection(cwd)}

${getObjectiveSection()}

${skillsSection ? `${skillsSection}` : ""}
${modesSection}

${resolvedRoleDefinition}

${await addCustomInstructions(baseInstructions, globalCustomInstructions || "", cwd, mode, {
	language: language ?? formatLanguage(vscode.env.language),
	rooIgnoreInstructions,
	settings,
})}`

	return basePrompt
}

export const SYSTEM_PROMPT = async (
	context: vscode.ExtensionContext,
	cwd: string,
	supportsComputerUse: boolean,
	mcpHub?: McpHub,
	diffStrategy?: DiffStrategy,
	mode: Mode = defaultModeSlug,
	customModePrompts?: CustomModePrompts,
	customModes?: ModeConfig[],
	globalCustomInstructions?: string,
	experiments?: Record<string, boolean>,
	language?: string,
	rooIgnoreInstructions?: string,
	settings?: SystemPromptSettings,
	todoList?: TodoItem[],
	modelId?: string,
	skillsManager?: SkillsManager,
): Promise<string> => {
	if (!context) {
		throw new Error("Extension context is required for generating system prompt")
	}

	// Check if it's a custom mode
	const promptComponent = getPromptComponent(customModePrompts, mode)

	// Get full mode config from custom modes or fall back to built-in modes
	const currentMode = getModeBySlug(mode, customModes) || modes.find((m) => m.slug === mode) || modes[0]

	return generatePrompt(
		context,
		cwd,
		supportsComputerUse,
		currentMode.slug,
		mcpHub,
		diffStrategy,
		promptComponent,
		customModes,
		globalCustomInstructions,
		experiments,
		language,
		rooIgnoreInstructions,
		settings,
		todoList,
		modelId,
		skillsManager,
	)
}
