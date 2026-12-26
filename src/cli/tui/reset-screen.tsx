/**
 * ResetScreen — "Comenzar desde 0" en la TUI (C33.03, 2026-12-23)
 *
 * Equivalente del diálogo de la extensión (ResetStateDialog): casillas por
 * categoría (todas desmarcadas; vacías deshabilitadas), modo de borrado solo
 * si hay algo marcado, aviso al elegir definitivo, Cancelar / Restablecer.
 *
 * Teclado: ↑/↓ moverse · Espacio/Enter marcar · ←/→ modo y botones · Esc cancelar.
 */

import React, { useEffect, useState } from "react"
import { Box, Text, useInput, useStdout } from "ink"
import type { ResetCategory, ResetInventoryEntry } from "@ren-code/types"

import { PALETTE, paint, bold, dim } from "./theme"
import {
	CATEGORY_LABELS,
	SHARED_CATEGORIES,
	collectCliResetInventory,
	runCliReset,
	trashAvailable,
	type CliResetFailure,
} from "../reset"

interface Props {
	accent: string
	onCancel: () => void
	/** Reset hecho (con o sin fallos) y el usuario confirmó seguir al wizard. */
	onDone: () => void
}

type Phase = "loading" | "choose" | "running" | "result"

export const ResetScreen: React.FC<Props> = ({ accent, onCancel, onDone }) => {
	const [phase, setPhase] = useState<Phase>("loading")
	const [entries, setEntries] = useState<ResetInventoryEntry[]>([])
	const [selected, setSelected] = useState<ResetCategory[]>([])
	const [useTrash, setUseTrash] = useState(trashAvailable())
	const [focus, setFocus] = useState(0)
	const [failures, setFailures] = useState<CliResetFailure[]>([])

	useEffect(() => {
		collectCliResetInventory().then((e) => {
			setEntries(e)
			setPhase("choose")
		})
	}, [])

	const isEmpty = (e: ResetInventoryEntry) => e.paths.length === 0 || e.count === 0
	// Foco: [categorías…] + [modo?] + [botones]
	const showMode = selected.length > 0
	const modeIdx = entries.length
	const buttonsIdx = entries.length + (showMode ? 1 : 0)
	const [button, setButton] = useState<0 | 1>(0) // 0 Cancelar · 1 Restablecer

	const confirm = async () => {
		setPhase("running")
		const failed = await runCliReset(entries, selected, useTrash)
		setFailures(failed)
		setPhase("result")
	}

	useInput((input, key) => {
		if (phase === "result") {
			if (key.return) onDone()
			return
		}
		if (phase !== "choose") return
		if (key.escape) return onCancel()
		if (key.upArrow) return setFocus((f) => Math.max(0, f - 1))
		if (key.downArrow || key.tab) return setFocus((f) => Math.min(buttonsIdx, f + 1))

		if (focus < entries.length) {
			const e = entries[focus]
			if ((input === " " || key.return) && !isEmpty(e)) {
				setSelected((s) => (s.includes(e.category) ? s.filter((c) => c !== e.category) : [...s, e.category]))
			}
			return
		}
		if (showMode && focus === modeIdx) {
			if ((key.leftArrow || key.rightArrow || input === " ") && trashAvailable()) setUseTrash((v) => !v)
			return
		}
		if (focus === buttonsIdx) {
			if (key.leftArrow) setButton(0)
			if (key.rightArrow) setButton(1)
			if (key.return) {
				if (button === 0) onCancel()
				else void confirm()
			}
		}
	})

	// Si se desmarca todo con el foco en el modo, el foco salta a los botones.
	useEffect(() => {
		if (focus > buttonsIdx) setFocus(buttonsIdx)
	}, [focus, buttonsIdx])

	// C33.09: en terminales bajas, sin espacios y solo las rutas de la categoría con foco.
	const compact = (useStdout().stdout?.rows ?? 24) < 34

	const sharedSelected = selected.some((c) => SHARED_CATEGORIES.includes(c))

	return (
		<Box flexDirection="column" paddingX={1} paddingY={compact ? 0 : 1} gap={compact ? 0 : 1}>
			<Text>
				🧹 {bold(PALETTE.coral, "Comenzar desde 0")}
			</Text>
			<Text wrap="wrap">
				Se borrarán siempre la identidad del asistente, sus instrucciones personalizadas y la configuración del proveedor (incluida la API key).
				Después se abrirá el asistente de configuración inicial.
			</Text>

			{phase === "loading" && <Text>{dim("Buscando archivos de configuración…")}</Text>}

			{phase === "choose" && (
				<>
					<Box flexDirection="column">
						<Text wrap="wrap">{bold(PALETTE.user, "¿Deseas borrar también estos archivos?")}</Text>
						{entries.map((e, i) => {
							const empty = isEmpty(e)
							const on = selected.includes(e.category)
							const box = empty ? dim("[ ]") : on ? paint(accent, "[x]") : "[ ]"
							const pointer = focus === i ? paint(accent, "❯") : " "
							const count = empty ? "(no hay)" : `(${e.count} ${e.count === 1 ? "elemento" : "elementos"})`
							const name = CATEGORY_LABELS[e.category]
							return (
								<Box key={e.category} flexDirection="column">
									<Text>
										{pointer} {box} {empty ? dim(name) : focus === i ? bold(accent, name) : name} {dim(count)}
									</Text>
									{(!compact || focus === i) && e.paths.map((p) => (
										<Text key={p} wrap="wrap">
											{"      "}
											{dim(p)}
										</Text>
									))}
								</Box>
							)
						})}
					</Box>

					{sharedSelected && (
						<Text wrap="wrap">
							{paint(PALETTE.amber, "ⓘ Los comandos, skills, reglas y resúmenes de ~/.butterfly también los usa la extensión de VS Code.")}
						</Text>
					)}

					{showMode && (
						<Box flexDirection="column">
							<Text>
								{focus === modeIdx ? paint(accent, "❯ ") : "  "}
								{bold(PALETTE.user, "¿Cómo deseas borrarlos?")}
							</Text>
							{trashAvailable() ? (
								<Text>
									{"    "}
									{useTrash ? paint(accent, "(●) Mover a la papelera (recuperable)") : "( ) Mover a la papelera (recuperable)"}
									{"   "}
									{!useTrash ? paint(accent, "(●) Borrar de forma definitiva") : "( ) Borrar de forma definitiva"}
								</Text>
							) : (
								<Text wrap="wrap">
									{"    "}
									{dim("La papelera solo está disponible en Linux: se borrará de forma definitiva.")}
								</Text>
							)}
							{!useTrash && (
								<Text wrap="wrap">
									{"    "}
									{paint(PALETTE.amber, "Los archivos marcados se borrarán para siempre. Esta acción no se puede deshacer.")}
								</Text>
							)}
						</Box>
					)}

					<Box flexDirection="row" gap={2}>
						<Text>{focus === buttonsIdx && button === 0 ? <Text inverse> Cancelar </Text> : dim("[Cancelar]")}</Text>
						<Text>
							{focus === buttonsIdx && button === 1 ? (
								<Text inverse>{paint(PALETTE.coral, " Restablecer ")}</Text>
							) : (
								paint(PALETTE.coral, "[Restablecer]")
							)}
						</Text>
					</Box>
					<Text>{dim("↑/↓: moverse · Espacio: marcar · ←/→: elegir · Enter: confirmar · Esc: cancelar")}</Text>
				</>
			)}

			{phase === "running" && <Text>{paint(accent, "⠿ Restableciendo…")}</Text>}

			{phase === "result" && (
				<Box flexDirection="column" gap={1}>
					{failures.length === 0 ? (
						<Text>{paint(PALETTE.mint, "✓ Listo. Configuración restablecida.")}</Text>
					) : (
						<Box flexDirection="column">
							<Text wrap="wrap">
								{paint(
									PALETTE.amber,
									`La configuración se restableció, pero ${failures.length} ruta(s) no se pudieron borrar y quedaron sin cambios:`,
								)}
							</Text>
							{failures.map((f) => (
								<Text key={f.path} wrap="wrap">
									{"  "}
									{f.path}
									{dim(` → ${f.reason}`)}
								</Text>
							))}
						</Box>
					)}
					<Text>{dim("Enter para abrir el asistente de configuración inicial")}</Text>
				</Box>
			)}
		</Box>
	)
}
