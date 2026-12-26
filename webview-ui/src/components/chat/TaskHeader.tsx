import { memo, useCallback, useEffect, useRef, useState, useMemo } from "react"
import { useTranslation } from "react-i18next"
// C15.01 (2026-10-22): BarChart3 — trigger for the context breakdown popover
import { ChevronUp, ChevronDown, HardDriveDownload, HardDriveUpload, FoldVertical, ArrowLeft, Pencil, Check, X, BarChart3, Scissors } from "lucide-react"
import prettyBytes from "pretty-bytes"

import { type ClineMessage, type ContextActions, type ContextStrategy, MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS } from "@ren-code/types"

import { getModelMaxOutputTokens } from "@roo/api"

import { formatLargeNumber } from "@src/utils/format"
import { cn } from "@src/lib/utils"
import { StandardTooltip, Button, Table, TableBody, TableRow, TableCell, CircularProgress } from "@src/components/ui"
import { useExtensionState } from "@src/context/ExtensionStateContext"
import { useSelectedModel } from "@/components/ui/hooks/useSelectedModel"
import { vscode } from "@src/utils/vscode"

import Thumbnails from "../common/Thumbnails"

import { TaskActions } from "./TaskActions"
import { ContextWindowProgress } from "./ContextWindowProgress"
// C15.01 (2026-10-22): Context breakdown popover
import { ContextBreakdownPopover } from "./ContextBreakdownPopover"
// C24.01 (2026-10-30) + C26.01 (2026-11-03): texto de tarea con chips sutiles
// para tokens /comando (1 segmento) y rutas absolutas /a/b (2+ segmentos)
import { CommandMentionText } from "./CommandMentionText"
import { TodoListDisplay } from "./TodoListDisplay"
import { LucideIconButton } from "./LucideIconButton"

export interface TaskHeaderProps {
	task: ClineMessage
	tokensIn: number
	tokensOut: number
	cacheWrites?: number
	cacheReads?: number
	totalCost: number
	aggregatedCost?: number
	hasSubtasks?: boolean
	parentTaskId?: string
	costBreakdown?: string
	contextTokens: number
	buttonsDisabled: boolean
	handleCondenseContext: (taskId: string, strategy?: ContextStrategy) => void
	todos?: any[]
	isCondensing?: boolean
}

const TaskHeader = ({
	task,
	tokensIn,
	tokensOut,
	cacheWrites,
	cacheReads,
	totalCost,
	aggregatedCost,
	hasSubtasks,
	parentTaskId,
	costBreakdown,
	contextTokens,
	buttonsDisabled,
	handleCondenseContext,
	todos,
	// C15.02 (2026-10-22)
	isCondensing,
}: TaskHeaderProps) => {
	const { t } = useTranslation()
	const { apiConfiguration, currentTaskItem, contextStrategy, truncateKeepMode, truncateKeepPercent } =
		useExtensionState()
	const truncates = contextStrategy === "truncate"
	const { id: modelId, info: model } = useSelectedModel(apiConfiguration)
	const [isTaskExpanded, setIsTaskExpanded] = useState(false)
	// C15.01 (2026-10-22): popover open state
	const [showBreakdown, setShowBreakdown] = useState(false)

	// Iteration 02b (06/08/2026): Title editing state
	const [isEditingTitle, setIsEditingTitle] = useState(false)
	const [titleDraft, setTitleDraft] = useState("")

	const saveTitle = useCallback(() => {
		const trimmed = titleDraft.trim()
		if (currentTaskItem) {
			vscode.postMessage({
				type: "setTaskTitle",
				text: JSON.stringify({ id: currentTaskItem.id, title: trimmed || undefined }),
			})
		}
		setIsEditingTitle(false)
	}, [titleDraft, currentTaskItem])

	const cancelTitle = useCallback(() => {
		setIsEditingTitle(false)
		setTitleDraft("")
	}, [])

	const startEditingTitle = useCallback(() => {
		setIsEditingTitle(true)
		setTitleDraft(currentTaskItem?.title || "")
	}, [currentTaskItem])

	const textContainerRef = useRef<HTMLDivElement>(null)
	const textRef = useRef<HTMLDivElement>(null)
	const contextWindow = model?.contextWindow || 1

	// Calculate maxTokens (reserved for output) once for reuse in percentage and tooltip
	const maxTokens = useMemo(
		() =>
			model
				? getModelMaxOutputTokens({
						modelId,
						model,
						settings: apiConfiguration,
					})
				: 0,
		[model, modelId, apiConfiguration],
	)
	// vscode-lm reports maxTokens: -1 (unlimited); a negative reserve must not distort the window math.
	const reservedForOutput = maxTokens && maxTokens > 0 ? maxTokens : 0

	// C38.06 (2026-12-25): the engine knows whether truncating or condensing is worth it. Until it answers, both
	// stay enabled.
	const [contextActions, setContextActions] = useState<ContextActions>()
	const taskId = currentTaskItem?.id
	useEffect(() => {
		if (!isTaskExpanded || buttonsDisabled) return
		const onMessage = (event: MessageEvent) => {
			if (event.data?.type === "contextActionsResponse") setContextActions(event.data.contextActions)
		}
		window.addEventListener("message", onMessage)
		vscode.postMessage({ type: "getContextActions" })
		return () => window.removeEventListener("message", onMessage)
	}, [isTaskExpanded, buttonsDisabled, contextTokens, taskId, truncateKeepMode, truncateKeepPercent])

	const commonReason = isCondensing
		? t("chat:contextManagement.unavailable.inProgress")
		: buttonsDisabled
			? t("chat:contextManagement.unavailable.working")
			: (contextTokens || 0) <= contextWindow * MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS
				? t("chat:contextManagement.unavailable.lowUse", { percent: MIN_USE_FOR_MANUAL_CONTEXT_ACTIONS * 100 })
				: undefined
	const truncateReason =
		commonReason ?? (contextActions?.canTruncate === false ? t("chat:contextManagement.unavailable.truncate") : undefined)
	const condenseReason =
		commonReason ?? (contextActions?.canCondense === false ? t("chat:contextManagement.unavailable.condense") : undefined)

	// C38.03 (2026-12-25): both actions are always available, whatever the strategy chosen in Settings.
	const truncateButton = (
		<LucideIconButton
			title={t("chat:contextManagement.truncation.action")}
			icon={Scissors}
			disabled={!!truncateReason}
			disabledReason={truncateReason}
			onClick={() => currentTaskItem && handleCondenseContext(currentTaskItem.id, "truncate")}
		/>
	)

	const condenseButton = (
		<LucideIconButton
			title={t("chat:task.condenseContext")}
			icon={FoldVertical}
			disabled={!!condenseReason}
			disabledReason={condenseReason}
			onClick={() => currentTaskItem && handleCondenseContext(currentTaskItem.id, "condense")}
		/>
	)

	// C15.01 (2026-10-22): Context breakdown popover trigger (sits next to condenseButton)
	const breakdownButton = (
		<ContextBreakdownPopover
			open={showBreakdown}
			onOpenChange={setShowBreakdown}
			contextWindow={contextWindow}
			contextTokens={contextTokens || 0}
			onCondense={() => currentTaskItem && handleCondenseContext(currentTaskItem.id)}
			truncates={truncates}
			isCondensing={isCondensing}
			buttonsDisabled={buttonsDisabled}
		/>
	)

	const hasTodos = todos && Array.isArray(todos) && todos.length > 0

	// Determine if this is a subtask (has a parent)
	const isSubtask = !!parentTaskId

	const handleBackToParent = () => {
		if (parentTaskId) {
			vscode.postMessage({ type: "showTaskWithId", text: parentTaskId })
		}
	}

	return (
		<div className="group pt-2 pb-0 px-3">
			{isSubtask && (
				<div className="mb-2" onClick={(e) => e.stopPropagation()}>
					<Button
						variant="ghost"
						size="sm"
						onClick={handleBackToParent}
						className="flex items-center gap-1.5 text-xs text-vscode-descriptionForeground hover:text-vscode-foreground">
						<ArrowLeft className="size-3" />
						{t("chat:task.backToParentTask")}
					</Button>
				</div>
			)}
			<div
				className={cn(
					"px-3 pt-2.5 pb-2 flex flex-col gap-1.5 relative z-1 cursor-pointer",
					"bg-[color-mix(in_srgb,var(--vscode-input-background)_88%,var(--vscode-foreground))] hover:bg-[color-mix(in_srgb,var(--vscode-input-background)_82%,var(--vscode-foreground))]",
					"text-vscode-foreground/80 hover:text-vscode-foreground",
					"rounded-[var(--rencode-radius-surface)]",
				)}
				onClick={(e) => {
					// Don't expand if clicking on todos section
					if (e.target instanceof Element && e.target.closest("[data-todo-list]")) {
						return
					}

					// Don't expand if clicking on buttons or interactive elements
					if (
						e.target instanceof Element &&
						(e.target.closest("button") ||
							e.target.closest('[role="button"]') ||
							e.target.closest("[data-radix-popper-content-wrapper]") ||
							e.target.closest("img") ||
							e.target.tagName === "IMG")
					) {
						return
					}

					// Don't expand/collapse if user is selecting text
					const selection = window.getSelection()
					if (selection && selection.toString().length > 0) {
						return
					}

					setIsTaskExpanded(!isTaskExpanded)
				}}>
				<div className="flex justify-between items-center gap-0">
					<div className="flex items-center select-none grow min-w-0">
						<div className="grow min-w-0">
							{/* Iteration 02b: Title editing input */}
							{isTaskExpanded && isEditingTitle && (
								<div className="flex items-center gap-2 w-full" onClick={(e) => e.stopPropagation()}>
									<input
										type="text"
										value={titleDraft}
										onChange={(e) => setTitleDraft(e.target.value.slice(0, 256))}
										onKeyDown={(e) => {
											if (e.key === "Enter") saveTitle()
											if (e.key === "Escape") cancelTitle()
										}}
										placeholder={t("chat:task.titlePlaceholder")}
										className="flex-1 bg-vscode-input-background border border-vscode-input-border rounded-sm px-2 py-1 text-sm text-vscode-foreground outline-none"
										autoFocus
									/>
									<LucideIconButton icon={Check} title={t("chat:task.saveTitle")} onClick={saveTitle} />
									<LucideIconButton icon={X} title={t("chat:task.cancelTitle")} onClick={cancelTitle} />
								</div>
							)}
							{/* Expanded: show custom title or "Mensaje Inicial" */}
							{isTaskExpanded && !isEditingTitle && (
								<span className="font-bold">{currentTaskItem?.title || t("chat:task.title")}</span>
							)}
							{/* Collapsed: title or message (no edit button here) */}
							{!isTaskExpanded && (
								<div className="flex items-center gap-2 whitespace-nowrap overflow-hidden text-ellipsis">
									{currentTaskItem?.title ? (
										<span className="font-medium">{currentTaskItem.title}</span>
									) : (
										<CommandMentionText text={task.text} />
									)}
								</div>
							)}
						</div>
						<div className="flex items-center shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
							<StandardTooltip content={isTaskExpanded ? t("chat:task.collapse") : t("chat:task.expand")}>
								<button
									onClick={() => setIsTaskExpanded(!isTaskExpanded)}
									className="shrink-0 min-h-[20px] min-w-[20px] p-[2px] cursor-pointer opacity-85 hover:opacity-100 bg-transparent border-none rounded-md">
									{isTaskExpanded ? (
										<ChevronUp size={16} />
									) : (
										<ChevronDown size={16} className="opacity-0 group-hover:opacity-100" />
									)}
								</button>
							</StandardTooltip>
						</div>
					</div>
				</div>
				{!isTaskExpanded && contextWindow > 0 && (
					<div
						className="flex items-center justify-between text-sm text-muted-foreground/70"
						onClick={(e) => e.stopPropagation()}>
						<div className="flex items-center gap-2">
							<StandardTooltip
								content={(() => {
									const availableSpace = contextWindow - (contextTokens || 0) - reservedForOutput

									return (
										<Table className="text-base ml-1.5">
											<TableBody>
												<TableRow>
													<TableCell className="font-medium whitespace-nowrap">
														{t("chat:tokenProgress.tokensUsedLabel")}
													</TableCell>
													<TableCell className="text-right text-[0.9em] font-mono">
														{formatLargeNumber(contextTokens || 0)} /{" "}
														{formatLargeNumber(contextWindow)}
													</TableCell>
												</TableRow>
												{reservedForOutput > 0 && (
													<TableRow>
														<TableCell className="font-medium whitespace-nowrap">
															{t("chat:tokenProgress.reservedForResponseLabel")}
														</TableCell>
														<TableCell className="text-right text-[0.9em] font-mono">
															{formatLargeNumber(reservedForOutput)}
														</TableCell>
													</TableRow>
												)}
												{availableSpace > 0 && (
													<TableRow>
														<TableCell className="font-medium whitespace-nowrap">
															{t("chat:tokenProgress.availableSpaceLabel")}
														</TableCell>
														<TableCell className="text-right text-[0.9em] font-mono">
															{formatLargeNumber(availableSpace)}
														</TableCell>
													</TableRow>
												)}
											</TableBody>
										</Table>
									)
								})()}
								side="top"
								sideOffset={8}>
								<span className="flex items-center gap-1.5">
									{(() => {
										// Calculate percentage of available input space used
										// Available input space = context window - reserved for output
										const availableInputSpace = contextWindow - reservedForOutput
										const percentage =
											availableInputSpace > 0
												? Math.round(((contextTokens || 0) / availableInputSpace) * 100)
												: 0
										// Iteration 15 (2026-07-10): Dynamic color based on 70% threshold
										const contextColor = percentage >= 75
											? "var(--rencode-color-context-warning)"
											: "var(--rencode-color-context-safe)"
										return (
											<>
												<CircularProgress percentage={percentage} strokeColor={contextColor} />
												{/* (2026-10-24): el texto queda neutro (escala de grises); solo el círculo lleva el color (acento/rojo) */}
												<span style={{ color: "var(--vscode-foreground)", fontWeight: 600 }}>Ventana de contexto utilizada: {percentage}%</span>
											</>
										)
									})()}
								</span>
							</StandardTooltip>
							{!!totalCost && (
								<>
									<span>·</span>
									<StandardTooltip
										content={
											hasSubtasks ? (
												<div>
													<div>
														{t("chat:costs.totalWithSubtasks", {
															cost: (aggregatedCost ?? totalCost).toFixed(2),
														})}
													</div>
													{costBreakdown && (
														<div className="text-xs mt-1">{costBreakdown}</div>
													)}
												</div>
											) : (
												<div>{t("chat:costs.total", { cost: totalCost.toFixed(2) })}</div>
											)
										}
										side="top"
										sideOffset={8}>
										<>
											<span>
												${(aggregatedCost ?? totalCost).toFixed(2)}
												{hasSubtasks && (
													<span
														className="text-xs ml-1"
														title={t("chat:costs.includesSubtasks")}>
														*
													</span>
												)}
											</span>
										</>
									</StandardTooltip>
								</>
							)}
						</div>
					</div>
				)}
				{/* Expanded state: Show task text and images */}
				{isTaskExpanded && (
					<>
						<div
							ref={textContainerRef}
							className="text-vscode-font-size overflow-y-auto break-words break-anywhere relative">
							<div
								ref={textRef}
								className="overflow-auto max-h-80 whitespace-pre-wrap break-words break-anywhere cursor-text py-0.5"
								style={{
									display: "-webkit-box",
									WebkitLineClamp: "unset",
									WebkitBoxOrient: "vertical",
								}}>
								<CommandMentionText text={task.text} />
							</div>
						</div>
						{task.images && task.images.length > 0 && <Thumbnails images={task.images} />}

						<div onClick={(e) => e.stopPropagation()}>
							<TaskActions item={currentTaskItem} buttonsDisabled={buttonsDisabled} onEditTitle={startEditingTitle} />
						</div>

						<div className="pt-3 mt-2 -mx-2.5 px-2.5 border-t border-vscode-sideBar-background">
							<table className="w-full text-sm">
								<tbody>
									{contextWindow > 0 && (
										<tr>
											<th
												className="font-medium text-left align-top w-1 whitespace-nowrap pr-3 h-[24px]"
												data-testid="context-window-label">
												{t("chat:task.contextWindow")}
											</th>
											<td className="font-light align-top">
												<div className={`max-w-md -mt-1.5 flex flex-nowrap gap-1`}>
													<ContextWindowProgress
														contextWindow={contextWindow}
														contextTokens={contextTokens || 0}
														maxTokens={maxTokens || undefined}
													/>
													{truncateButton}
													{condenseButton}
													{/* C15.01 (2026-10-22): context breakdown popover */}
													{breakdownButton}
												</div>
											</td>
										</tr>
									)}

									<tr>
										<th className="font-medium text-left align-top w-1 whitespace-nowrap pr-3 h-[24px]">
											{t("chat:task.tokens")}
										</th>
										<td className="font-light align-top">
											<div className="flex items-center gap-1 flex-wrap">
												{typeof tokensIn === "number" && tokensIn > 0 && (
													<span>↑ {formatLargeNumber(tokensIn)}</span>
												)}
												{typeof tokensOut === "number" && tokensOut > 0 && (
													<span>↓ {formatLargeNumber(tokensOut)}</span>
												)}
											</div>
										</td>
									</tr>

									{((typeof cacheReads === "number" && cacheReads > 0) ||
										(typeof cacheWrites === "number" && cacheWrites > 0)) && (
										<tr>
											<th className="font-medium text-left align-top w-1 whitespace-nowrap pr-3 h-[24px]">
												{t("chat:task.cache")}
											</th>
											<td className="font-light align-top">
												<div className="flex items-center gap-1 flex-wrap">
													{typeof cacheWrites === "number" && cacheWrites > 0 && (
														<>
															<HardDriveDownload className="size-2.5" />
															<span>{formatLargeNumber(cacheWrites)}</span>
														</>
													)}
													{typeof cacheReads === "number" && cacheReads > 0 && (
														<>
															<HardDriveUpload className="size-2.5" />
															<span>{formatLargeNumber(cacheReads)}</span>
														</>
													)}
												</div>
											</td>
										</tr>
									)}

									{!!totalCost && (
										<tr>
											<th className="font-medium text-left align-top w-1 whitespace-nowrap pr-3 h-[24px]">
												{t("chat:task.apiCost")}
											</th>
											<td className="font-light align-top">
												<StandardTooltip
													content={
														hasSubtasks ? (
															<div>
																<div>
																	{t("chat:costs.totalWithSubtasks", {
																		cost: (aggregatedCost ?? totalCost).toFixed(2),
																	})}
																</div>
																{costBreakdown && (
																	<div className="text-xs mt-1">{costBreakdown}</div>
																)}
															</div>
														) : (
															<div>
																{t("chat:costs.total", { cost: totalCost.toFixed(2) })}
															</div>
														)
													}
													side="top"
													sideOffset={8}>
													<span>
														${(aggregatedCost ?? totalCost).toFixed(2)}
														{hasSubtasks && (
															<span
																className="text-xs ml-1"
																title={t("chat:costs.includesSubtasks")}>
																*
															</span>
														)}
													</span>
												</StandardTooltip>
											</td>
										</tr>
									)}

									{/* Iteration 7 (2026-07-09): Size display hidden — simplifies the UI by removing task size information */}
									{/* Size display commented out below */}
									{/*
									{!!currentTaskItem?.size && currentTaskItem.size > 0 && (
										<tr>
											<th className="font-medium text-left align-top w-1 whitespace-nowrap pr-2 h-[20px]">
												{t("chat:task.size")}
											</th>
											<td className="font-light align-top">
												{prettyBytes(currentTaskItem.size)}
											</td>
										</tr>
									)}
									*/}
								</tbody>
							</table>
						</div>
					</>
				)}
				{/* Todo list - always shown at bottom when todos exist */}
				{hasTodos && <TodoListDisplay todos={todos ?? (task as any)?.tool?.todos ?? []} />}
			</div>
		</div>
	)
}

export default memo(TaskHeader)
