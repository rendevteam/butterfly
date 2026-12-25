import type OpenAI from "openai"
import accessMcpResource from "./access_mcp_resource"
import { apply_diff } from "./apply_diff"
import applyPatch from "./apply_patch"
import askFollowupQuestion from "./ask_followup_question"
import { createAskForAssistanceTool, type AskForAssistanceToolOptions } from "./ask_for_assistance"
// C17.01 (2026-10-25): check_assistance (poll a parallel assistance task)
import checkAssistance from "./check_assistance"
// C20.01 (2026-10-27): build_summary (Resumen Dinámico — progressive continuity artifact)
import { createBuildSummaryTool, type BuildSummaryToolOptions } from "./build_summary"
// C25.01 (2026-11-07): agent_evolve (Agent Evolution — durable system-prompt improvements)
import { createAgentEvolveTool } from "./agent_evolve"
import attemptCompletion from "./attempt_completion"
import codebaseSearch from "./codebase_search"
import editTool from "./edit"
import executeCommand from "./execute_command"
// C6.01 (2026-08-15): fetch_url native tool
import fetchUrl from "./fetch_url"
import generateImage from "./generate_image"
import listFiles from "./list_files"
import newTask from "./new_task"
import readCommandOutput from "./read_command_output"
import { createReadFileTool, type ReadFileToolOptions } from "./read_file"
import runSlashCommand from "./run_slash_command"
import skill from "./skill"
import searchReplace from "./search_replace"
import edit_file from "./edit_file"
import searchFiles from "./search_files"
import searchWeb from "./search_web"
import switchMode from "./switch_mode"
import updateTodoList from "./update_todo_list"
import writeToFile from "./write_to_file"

export { getMcpServerTools } from "./mcp_server"
export { convertOpenAIToolToAnthropic, convertOpenAIToolsToAnthropic } from "./converters"
export type { ReadFileToolOptions } from "./read_file"

/**
 * Options for customizing the native tools array.
 */
export interface NativeToolsOptions {
	/** Whether the model supports image processing (default: false) */
	supportsImages?: boolean
	// C17.03 (2026-10-25): assistance profile context injected into the ask_for_assistance
	// `profile` parameter description, so the model never has to guess a profile name.
	assistance?: AskForAssistanceToolOptions
	// C20.01 (2026-10-27): build_summary detail level injected into the tool description.
	buildSummary?: BuildSummaryToolOptions
}


/**
 * Get native tools array, optionally customizing based on settings.
 *
 * @param options - Configuration options for the tools
 * @returns Array of native tool definitions
 */
export function getNativeTools(options: NativeToolsOptions = {}): OpenAI.Chat.ChatCompletionTool[] {
	const { supportsImages = false, assistance, buildSummary } = options

	const readFileOptions: ReadFileToolOptions = {
		supportsImages,
	}

	// C17.03 (2026-10-25): build ask_for_assistance with the current assistance config so
	// the `profile` parameter description names the configured default profile.
	const askForAssistance = createAskForAssistanceTool(assistance)
	// C20.01 (2026-10-27): build build_summary with the configured detail level.
	const buildSummaryTool = createBuildSummaryTool(buildSummary)
	// C25.01 (2026-11-07): agent_evolve (durable system-prompt improvements).
	const agentEvolveTool = createAgentEvolveTool()

	return [
		accessMcpResource,
		apply_diff,
		applyPatch,
		askFollowupQuestion,
		// C17.01 (2026-10-25): parallel assistance (delegate side-quests to a secondary model)
		askForAssistance,
		checkAssistance,
		// C20.01 (2026-10-27): dynamic summary (progressive continuity artifact)
		buildSummaryTool,
		// C25.01 (2026-11-07): Agent Evolution (durable system-prompt improvements)
		agentEvolveTool,
		attemptCompletion,
		codebaseSearch,
		searchWeb,
		// C6.01 (2026-08-15): fetch_url native tool
		fetchUrl,
		executeCommand,
		generateImage,
		listFiles,
		newTask,
		readCommandOutput,
		createReadFileTool(readFileOptions),
		runSlashCommand,
		skill,
		searchReplace,
		edit_file,
		editTool,
		searchFiles,
		switchMode,
		updateTodoList,
		writeToFile,
	] satisfies OpenAI.Chat.ChatCompletionTool[]
}

// Backward compatibility: export default tools with line ranges enabled
export const nativeTools = getNativeTools()
