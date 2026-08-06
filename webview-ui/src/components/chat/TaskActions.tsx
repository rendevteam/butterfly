import { useState } from "react"
import { useTranslation } from "react-i18next"

import type { HistoryItem } from "@roo-code/types"

import { vscode } from "@/utils/vscode"
import { useCopyToClipboard } from "@/utils/clipboard"
import { useExtensionState } from "@/context/ExtensionStateContext"

import { DeleteTaskDialog } from "../history/DeleteTaskDialog"
import { CopyIcon, CheckIcon, DownloadIcon, Trash2Icon, FileJsonIcon, MessageSquareCodeIcon, Heart } from "lucide-react"
import { LucideIconButton } from "./LucideIconButton"
import { StandardTooltip } from "../ui/standard-tooltip"

interface TaskActionsProps {
	item?: HistoryItem
	buttonsDisabled: boolean
}

export const TaskActions = ({ item, buttonsDisabled }: TaskActionsProps) => {
	const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)
	const { t } = useTranslation()
	const { copyWithFeedback, showCopyFeedback } = useCopyToClipboard()
	const { debug } = useExtensionState()

	// Iteración 21 (2026-07-14): Animaciones sutiles para botones de acción
	return (
		<div className="flex flex-row items-center -ml-0.5 mt-1 gap-1">
			<LucideIconButton
				icon={DownloadIcon}
				title={t("chat:task.export")}
				// ren-animate-button-press: efecto de presión al hacer clic
				className="ren-animate-button-press"
				onClick={() => vscode.postMessage({ type: "exportCurrentTask" })}
			/>

			{item?.task && (
				<LucideIconButton
					icon={showCopyFeedback ? CheckIcon : CopyIcon}
					title={t("history:copyPrompt")}
					className="ren-animate-button-press"
					onClick={(e) => copyWithFeedback(item.task, e)}
				/>
			)}
			{!!item?.size && item.size > 0 && (
				<>
					{/* Iteration 28 (2025-08-10): Favorite toggle button */}
					<StandardTooltip content={item.isFavorite ? t("history:removeFromFavorites") : t("history:addToFavorites")}>
						<button
							type="button"
							className="relative inline-flex items-center justify-center bg-transparent border-none p-1.5 rounded-full text-vscode-foreground opacity-85 transition-all duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder active:bg-[rgba(255,255,255,0.1)] cursor-pointer hover:opacity-100 hover:bg-[rgba(255,255,255,0.03)] ren-animate-button-press"
							style={{ fontSize: 16.5, ...(item.isFavorite ? { color: "var(--rencode-color-favorite)" } : {}) }}
							onClick={(e) => {
								e.stopPropagation()
								vscode.postMessage({ type: "toggleFavorite", text: item.id })
							}}>
							<Heart className="size-3.5" fill={item.isFavorite ? "currentColor" : "none"} />
						</button>
					</StandardTooltip>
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
						// ren-animate-scale-in: efecto de escala al abrir el diálogo
						<DeleteTaskDialog
							taskId={deleteTaskId}
							onOpenChange={(open) => !open && setDeleteTaskId(null)}
							open
						/>
					)}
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
