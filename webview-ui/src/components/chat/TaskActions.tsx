import { useState } from "react"
import { useTranslation } from "react-i18next"

import type { HistoryItem } from "@ren-code/types"

import { vscode } from "@/utils/vscode"
import { useExtensionState } from "@/context/ExtensionStateContext"

import { DeleteTaskDialog } from "../history/DeleteTaskDialog"
import { DownloadIcon, Trash2Icon, FileJsonIcon, MessageSquareCodeIcon, Heart, FileType, FileText } from "lucide-react"
import { LucideIconButton } from "./LucideIconButton"
import { StandardTooltip } from "../ui/standard-tooltip"

// Iteration C2.02b: Simplified to Delete + Favorite only
interface TaskActionsProps {
	item?: HistoryItem
	buttonsDisabled: boolean
	onEditTitle?: () => void // Mantenido para compatibilidad con TaskHeader
}

export const TaskActions = ({ item, buttonsDisabled, onEditTitle }: TaskActionsProps) => {
	const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)
	const { t } = useTranslation()
	const { debug, buildSummary } = useExtensionState()

	return (
		<div className="flex flex-row items-center -ml-0.5 mt-1 gap-1">
			{!!item?.size && item.size > 0 && (
				<>
					{/* Iteration 02b: Edit title button */}
					{onEditTitle && (
						<LucideIconButton
							icon={FileType}
							title={t("chat:task.editTitle")}
							className="ren-animate-button-press"
							onClick={(e) => {
								e.stopPropagation()
								onEditTitle()
							}}
						/>
					)}
						{/* Export */}
						<LucideIconButton
							icon={DownloadIcon}
							title={t("chat:task.export")}
							className="ren-animate-button-press"
							onClick={() => vscode.postMessage({ type: "exportCurrentTask" })}
						/>
						{/* C20.01 (2026-10-27): Open dynamic summary artifact (one click) */}
						{buildSummary?.enabled === true && item?.id && (
							<LucideIconButton
								icon={FileText}
								title={t("chat:task.openSummary")}
								className="ren-animate-button-press"
								onClick={(e) => {
									e.stopPropagation()
									vscode.postMessage({ type: "openSummary", text: item.id })
								}}
							/>
						)}
						{/* Delete */}
						<LucideIconButton
							icon={Trash2Icon}
							title={t("chat:task.delete")}
							disabled={buttonsDisabled}
							className="ren-animate-button-press"
							onClick={(e) => {
								e.stopPropagation()
								if (e.shiftKey) {
									vscode.postMessage({ type: "deleteTaskWithId", text: item.id })
								} else {
									setDeleteTaskId(item.id)
								}
							}}
						/>
						{deleteTaskId && (
							<DeleteTaskDialog
								taskId={deleteTaskId}
								onOpenChange={(open) => !open && setDeleteTaskId(null)}
								open
							/>
						)}
						{/* Pipe separator */}
						<div className="w-px h-4 bg-vscode-descriptionForeground/30 mx-0.5" />
						{/* Favorite */}
						<StandardTooltip content={item.isFavorite ? t("history:removeFromFavorites") : t("history:addToFavorites")}>
						<button
							type="button"
							className="relative inline-flex items-center justify-center bg-transparent border-none p-1.5 rounded-full text-vscode-foreground opacity-85 transition-all duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder active:bg-[var(--rencode-surface-active)] cursor-pointer hover:opacity-100 hover:bg-[var(--rencode-surface-hover)] ren-animate-button-press"
							style={{ fontSize: 16.5, ...(item.isFavorite ? { color: "var(--rencode-color-favorite)" } : {}) }}
							onClick={(e) => {
								e.stopPropagation()
								vscode.postMessage({ type: "toggleFavorite", text: item.id })
							}}>
							<Heart className="size-3.5" fill={item.isFavorite ? "currentColor" : "none"} />
						</button>
					</StandardTooltip>
				</>
			)}
			{debug && item?.id && (
				<>
					<LucideIconButton
						icon={FileJsonIcon}
						title={t("chat:task.openApiHistory")}
						className="ren-animate-button-press"
						onClick={() => vscode.postMessage({ type: "openDebugApiHistory" })}
					/>
					<LucideIconButton
						icon={MessageSquareCodeIcon}
						title={t("chat:task.openUiHistory")}
						className="ren-animate-button-press"
						onClick={() => vscode.postMessage({ type: "openDebugUiHistory" })}
					/>
				</>
			)}
		</div>
	)
}
