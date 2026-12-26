// C32.01 (2026-12-23): Reset desde 0 — diálogo de confirmación del botón "Restablecer".
// Ajustes, perfiles de proveedor y modos se borran siempre. Los archivos de
// configuración globales se borran solo si el usuario marca su categoría
// (todas desmarcadas por defecto), a la papelera o de forma definitiva.

import { useEffect, useState } from "react"
import { TriangleAlert } from "lucide-react"

import type { ExtensionMessage, ResetCategory, ResetInventoryEntry } from "@ren-code/types"

import { useAppTranslation } from "@/i18n/TranslationContext"
import { vscode } from "@/utils/vscode"
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	Button,
	Checkbox,
	RadioGroup,
	RadioGroupItem,
} from "@/components/ui"
import { AnimatedEllipsis } from "@src/components/chat/AnimatedEllipsis"

interface ResetStateDialogProps {
	open: boolean
	onOpenChange: (open: boolean) => void
}

export const ResetStateDialog = ({ open, onOpenChange }: ResetStateDialogProps) => {
	const { t } = useAppTranslation()
	const [entries, setEntries] = useState<ResetInventoryEntry[] | null>(null)
	const [selected, setSelected] = useState<ResetCategory[]>([])
	const [useTrash, setUseTrash] = useState(true)

	// Al abrir: estado limpio (nada marcado, papelera) + inventario fresco.
	useEffect(() => {
		if (!open) {
			return
		}
		setEntries(null)
		setSelected([])
		setUseTrash(true)

		const handleMessage = (event: MessageEvent<ExtensionMessage>) => {
			const message = event.data
			if (message.type === "resetInventory") {
				setEntries(message.payload?.entries ?? [])
			}
		}
		window.addEventListener("message", handleMessage)
		vscode.postMessage({ type: "requestResetInventory" })
		return () => window.removeEventListener("message", handleMessage)
	}, [open])

	const toggle = (category: ResetCategory, checked: boolean) =>
		setSelected((prev) => (checked ? [...prev, category] : prev.filter((c) => c !== category)))

	const onConfirm = () => {
		vscode.postMessage({ type: "resetState", payload: { categories: selected, useTrash } })
		onOpenChange(false)
	}

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			{/* C32.02 (2026-12-23): columna con minmax(0,1fr) para que las rutas largas no
			    ensanchen el grid (se cortaba el texto y los botones quedaban fuera); scroll
			    vertical si la vista es baja. */}
			<AlertDialogContent className="max-h-[calc(100vh-2rem)] max-w-md grid-cols-[minmax(0,1fr)] overflow-y-auto">
				<AlertDialogHeader>
					<AlertDialogTitle>{t("settings:resetDialog.title")}</AlertDialogTitle>
					<AlertDialogDescription className="text-vscode-foreground">
						{t("settings:resetDialog.always")}
					</AlertDialogDescription>
				</AlertDialogHeader>

				<div className="flex min-w-0 flex-col gap-3">
					<div className="text-sm font-medium">{t("settings:resetDialog.filesQuestion")}</div>

					{entries === null ? (
						<div className="text-sm text-vscode-descriptionForeground">
							<AnimatedEllipsis text={t("settings:resetDialog.loading")} />
						</div>
					) : (
						<div className="flex min-w-0 flex-col gap-2">
							{entries.map((entry) => {
								// C32.02: sin rutas o sin elementos (p. ej. carpeta de tareas vacía) = nada que borrar
								const empty = entry.paths.length === 0 || entry.count === 0
								const id = `reset-${entry.category}`
								return (
									<label
										key={entry.category}
										htmlFor={id}
										className={`flex min-w-0 items-start gap-2 ${empty ? "opacity-50" : "cursor-pointer"}`}>
										<Checkbox
											id={id}
											className="mt-0.5"
											disabled={empty}
											checked={selected.includes(entry.category)}
											onCheckedChange={(checked) => toggle(entry.category, checked === true)}
										/>
										<div className="flex min-w-0 flex-col">
											<span className="text-sm">
												{t(`settings:resetDialog.categories.${entry.category}`)}{" "}
												<span className="text-vscode-descriptionForeground">
													{empty
														? t("settings:resetDialog.none")
														: t("settings:resetDialog.count", { count: entry.count })}
												</span>
											</span>
											{entry.paths.map((p) => (
												<span
													key={p}
													title={p}
													className="break-all font-mono text-xs text-vscode-descriptionForeground">
													{p}
												</span>
											))}
										</div>
									</label>
								)
							})}
						</div>
					)}

					{selected.length > 0 && (
						<div className="flex flex-col gap-2">
							<div className="text-sm font-medium">{t("settings:resetDialog.modeQuestion")}</div>
							<RadioGroup
								value={useTrash ? "trash" : "permanent"}
								onValueChange={(value) => setUseTrash(value === "trash")}>
								<label className="flex cursor-pointer items-center gap-2 text-sm">
									<RadioGroupItem value="trash" />
									{t("settings:resetDialog.trash")}
								</label>
								<label className="flex cursor-pointer items-center gap-2 text-sm">
									<RadioGroupItem value="permanent" />
									{t("settings:resetDialog.permanent")}
								</label>
							</RadioGroup>
							{!useTrash && (
								<div className="flex items-start gap-2 rounded border border-vscode-inputValidation-warningBorder bg-vscode-inputValidation-warningBackground p-2 text-xs">
									<TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
									{t("settings:resetDialog.permanentWarning")}
								</div>
							)}
						</div>
					)}
				</div>

				<AlertDialogFooter>
					<AlertDialogCancel asChild>
						<Button variant="secondary">{t("settings:resetDialog.cancel")}</Button>
					</AlertDialogCancel>
					<Button variant="destructive" disabled={entries === null} onClick={onConfirm}>
						<TriangleAlert className="p-0.5" />
						{t("settings:resetDialog.confirm")}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
