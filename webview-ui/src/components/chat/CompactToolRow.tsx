import React, { memo } from "react"
import { ChevronRight, Check } from "lucide-react"
import type { ClineMessage, ClineSayTool } from "@ren-code/types"
import { cn } from "@/lib/utils"
import {
	BookOpen,
	Search,
	FileDiff,
	TerminalSquare,
	Globe,
	Link,
	ListTree,
	FolderTree,
	Plus,
	PocketKnife,
	Play,
	MessageCircle,
	WandSparkles,
	Edit,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { WebLink } from "./WebLink"

/**
 * Compact single-line rendering for tool messages when `groupByToolCalls` is enabled.
 * Shows icon + tool name + status. Click to expand the full ChatRow.
 *
 * groupByToolCalls (2026-10-19)
 */

// Map tool name (camelCase from ClineSayTool) to a lucide icon
const TOOL_ICONS: Record<string, LucideIcon> = {
	readFile: BookOpen,
	listFilesTopLevel: ListTree,
	listFilesRecursive: FolderTree,
	searchFiles: Search,
	codebaseSearch: Search,
	searchWeb: Globe,
	fetchUrl: Link,
	editedExistingFile: FileDiff,
	appliedDiff: FileDiff,
	newFileCreated: Plus,
	insertContent: Edit,
	searchAndReplace: Edit,
	executeCommand: TerminalSquare,
	readCommandOutput: TerminalSquare,
	useMcpTool: PocketKnife,
	accessMcpResource: PocketKnife,
	updateTodoList: ListTree,
	askFollowupQuestion: MessageCircle,
	attemptCompletion: Check,
	plan: WandSparkles,
	generateImage: WandSparkles,
	runSlashCommand: Play,
}

// Fallback icon
const DEFAULT_TOOL_ICON: LucideIcon = PocketKnife

// Get the display label for a tool
const TOOL_LABELS: Record<string, string> = {
	readFile: "read_file",
	listFilesTopLevel: "list_files",
	listFilesRecursive: "list_files",
	searchFiles: "search_files",
	codebaseSearch: "codebase_search",
	searchWeb: "search_web",
	fetchUrl: "fetch_url",
	editedExistingFile: "apply_diff",
	appliedDiff: "apply_diff",
	newFileCreated: "write_to_file",
	insertContent: "apply_diff",
	searchAndReplace: "apply_diff",
	executeCommand: "execute_command",
	readCommandOutput: "read_command_output",
	useMcpTool: "use_mcp_tool",
	accessMcpResource: "access_mcp_resource",
	updateTodoList: "update_todo_list",
	askFollowupQuestion: "ask_followup_question",
	attemptCompletion: "attempt_completion",
	plan: "plan",
	generateImage: "generate_image",
	runSlashCommand: "run_slash_command",
}

interface CompactToolRowProps {
	message: ClineMessage
	isLast: boolean
	onToggleExpand: (ts: number) => void
}

const CompactToolRow = memo(({ message, isLast, onToggleExpand }: CompactToolRowProps) => {
	// Parse the tool from the message
	let tool: ClineSayTool | null = null
	try {
		tool = JSON.parse(message.text || "{}")
	} catch {
		tool = null
	}

	const toolName = tool?.tool || ""
	const Icon = TOOL_ICONS[toolName] || DEFAULT_TOOL_ICON
	const label = TOOL_LABELS[toolName] || toolName

	// Status: "inProgress" if partial
	const isPartial = message.partial === true
	const isStreaming = isLast && isPartial

	// Extract a short context hint from tool params
	let contextHint = ""
	if (tool) {
		if (tool.path) {
			// Show just the filename for file operations
			const parts = tool.path.split("/")
			contextHint = parts[parts.length - 1] || tool.path
		} else if (tool.command) {
			contextHint = tool.command.length > 40 ? tool.command.slice(0, 37) + "…" : tool.command
		} else if (tool.query) {
			contextHint = tool.query.length > 40 ? tool.query.slice(0, 37) + "…" : tool.query
		} else if (tool.url) {
			contextHint = tool.url.replace(/^https?:\/\//, "").slice(0, 40)
		} else if (tool.searchPattern) {
			contextHint = tool.searchPattern.length > 40 ? tool.searchPattern.slice(0, 37) + "…" : tool.searchPattern
		}
	}

	return (
		<div
			className="flex items-center gap-1.5 py-0.5 px-2 text-xs text-vscode-descriptionForeground cursor-pointer rounded-sm hover:bg-vscode-list-hoverBackground select-none"
			onClick={(event) => {
				// C36.03: the link opens the page; the rest of the row expands it.
				if (!(event.target as Element).closest("a")) onToggleExpand(message.ts)
			}}
			data-testid="compact-tool-row">
			<ChevronRight
				size={10}
				className={cn("opacity-50 transition-transform", isStreaming && "opacity-80")}
			/>
			<Icon
				size={12}
				className={cn(
					"shrink-0",
					isStreaming ? "text-vscode-foreground animate-pulse" : "text-vscode-descriptionForeground",
				)}
			/>
			<span className="font-medium truncate">{label}</span>
			{contextHint &&
				(toolName === "fetchUrl" && tool?.url ? (
					<WebLink
						url={tool.url}
						className="truncate opacity-60 hover:opacity-100 font-mono text-[10px] max-w-[200px] text-inherit">
						{contextHint}
					</WebLink>
				) : (
					<span className="truncate opacity-60 font-mono text-[10px] max-w-[200px]">{contextHint}</span>
				))}
			{!isStreaming && <Check size={10} className="ml-auto shrink-0 opacity-40" />}
		</div>
	)
})

CompactToolRow.displayName = "CompactToolRow"

export default CompactToolRow
