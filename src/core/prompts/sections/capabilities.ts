import { McpHub } from "../../../services/mcp/McpHub"

/**
 * Builds the CAPABILITIES section of the system prompt.
 *
 * The MCP availability line is only emitted when at least one MCP server is actually
 * exposed to the current mode. When `allowedMcpServers` is provided, the hub's server
 * list is filtered by that allowlist BEFORE deciding whether to advertise MCP, so the
 * capability text matches the per-mode tool exposure:
 *   - `undefined` allowlist  → all connected servers count (backward compatible)
 *   - empty `[]` allowlist   → no servers count ⇒ MCP line omitted
 *   - populated allowlist    → only listed servers count
 *
 * @param cwd Current working directory used in the prompt text.
 * @param mcpHub Optional MCP hub. When omitted, the MCP line is never emitted.
 * @param allowedMcpServers Optional per-mode allowlist of MCP server names. When provided,
 *   the hub's servers are filtered to this set before determining MCP availability.
 */
export function getCapabilitiesSection(cwd: string, mcpHub?: McpHub, allowedMcpServers?: string[]): string {
	// Determine whether any MCP server is actually available to the current mode.
	// Filtering the hub's servers by the allowlist (when provided) keeps the capability
	// text consistent with the tools that are exposed for the mode.
	let hasMcpServers = false
	if (mcpHub) {
		let servers = mcpHub.getServers()
		if (allowedMcpServers) {
			const allowSet = new Set(allowedMcpServers)
			servers = servers.filter((server) => allowSet.has(server.name))
		}
		hasMcpServers = servers.length > 0
	}

	// Iteration 5a (2026-07-09): Reduced verbosity — removed duplication with rules.ts (environment_details, execute_command). Condensed list_files explanation.
	return `====
	
	CAPABILITIES
	
	- You have access to tools for executing CLI commands, listing files, viewing source code, regex search, reading/writing files, and asking follow-up questions.
	- On initial task, environment_details includes a recursive file listing of '${cwd}'. Use list_files to explore further (pass 'true' for recursive, false for top-level).
	- Use execute_command to run CLI commands on the user's computer. Prefer CLI commands over executable scripts. Each command runs in a new terminal instance.${
		hasMcpServers
			? `
	- You have access to MCP servers providing additional tools and resources.
	`
			: ""
	}`
}
