import { memo, useMemo, useState } from "react"
import { Trash2 } from "lucide-react"

import { vscode } from "@src/utils/vscode"
import { useAppTranslation } from "@src/i18n/TranslationContext"

import { useTaskSearch } from "./useTaskSearch"
import { useGroupedTasks } from "./useGroupedTasks"
import TaskGroupItem from "./TaskGroupItem"
import { DeleteTaskDialog } from "./DeleteTaskDialog"
import { BatchDeleteTaskDialog } from "./BatchDeleteTaskDialog"

const HistoryPreview = () => {
	const { tasks, searchQuery } = useTaskSearch()
	const { groups, toggleExpand } = useGroupedTasks(tasks, searchQuery)
	const { t } = useAppTranslation()
	// Iteration C2.02b: Use confirmation dialog instead of direct delete
	const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)
	// C30 (2026-11-28): Delete all tasks button
	const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false)

	const handleViewAllHistory = () => {
		vscode.postMessage({ type: "switchTab", tab: "history" })
	}

	// Iteration C2.02b: Delete handler for preview — opens confirmation dialog
	const handleDelete = (taskId: string) => {
		setDeleteTaskId(taskId)
	}

	// C28 (2026-11-13): show featured ("Destacados") first, then the rest of the chats.
	const favoriteGroups = useMemo(() => groups.filter((g) => g.parent.isFavorite), [groups])
	const restGroups = useMemo(() => groups.filter((g) => !g.parent.isFavorite), [groups])
	// Only the non-featured section is capped, so the preview stays compact.
	const displayRestGroups = restGroups.slice(0, 6)

	const hasFavorites = favoriteGroups.length > 0
	const hasRest = displayRestGroups.length > 0

	return (
		<div className="flex flex-col gap-1">
			<div className="flex flex-wrap items-center justify-between mt-4 mb-2">
				<h2 className="font-semibold text-lg grow m-0">{t("history:recentTasks")}</h2>
				<div className="flex items-center gap-2">
					<button
						onClick={handleViewAllHistory}
						className="text-base text-vscode-descriptionForeground hover:text-vscode-textLink-foreground transition-colors cursor-pointer"
						aria-label={t("history:viewAllHistory")}>
						{t("history:viewAllHistory")}
					</button>
					{(hasFavorites || hasRest) && (
						<>
							<div
								aria-hidden
								className="h-4 w-px shrink-0"
								style={{ backgroundColor: "var(--rencode-surface-border)" }}
							/>
							<button
								onClick={() => setShowDeleteAllDialog(true)}
								className="text-vscode-descriptionForeground hover:text-vscode-errorForeground transition-colors cursor-pointer p-0.5 rounded hover:bg-vscode-toolbar-hoverBackground"
								aria-label={t("history:deleteAllTasks")}
								title={t("history:deleteAllTasks")}>
								<Trash2 className="w-4 h-4" />
							</button>
						</>
					)}
				</div>
			</div>

			{hasFavorites && (
				<div className="px-1 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-50 select-none">
					{t("history:favorites")}
				</div>
			)}
			{hasFavorites && (
				<>
					{favoriteGroups.map((group) => (
						<TaskGroupItem
							key={group.parent.id}
							group={group}
							variant="compact"
							onDelete={handleDelete}
							onToggleExpand={() => toggleExpand(group.parent.id)}
							onToggleSubtaskExpand={toggleExpand}
						/>
					))}
				</>
			)}

			{hasFavorites && hasRest && (
				<div
					aria-hidden
					data-testid="history-preview-divider"
					className="mx-1 my-1 h-px shrink-0"
					style={{ backgroundColor: "var(--rencode-surface-border)" }}
				/>
			)}

			{hasRest && (
				<>
					{displayRestGroups.map((group) => (
						<TaskGroupItem
							key={group.parent.id}
							group={group}
							variant="compact"
							onDelete={handleDelete}
							onToggleExpand={() => toggleExpand(group.parent.id)}
							onToggleSubtaskExpand={toggleExpand}
						/>
					))}
				</>
			)}

			{deleteTaskId && (
				<DeleteTaskDialog
					taskId={deleteTaskId}
					onOpenChange={(open) => !open && setDeleteTaskId(null)}
					open
				/>
			)}

			{showDeleteAllDialog && (
				<BatchDeleteTaskDialog
					taskIds={tasks.map((t) => t.id)}
					onOpenChange={(open) => !open && setShowDeleteAllDialog(false)}
					open
				/>
			)}
		</div>
	)
}

export default memo(HistoryPreview)
