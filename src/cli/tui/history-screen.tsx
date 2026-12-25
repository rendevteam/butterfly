/**
 * HistoryScreen — Historial de Tareas (C33.10, 2026-12-23)
 *
 * Equivalente de HistoryView en la extensión: búsqueda (fzf), filtro por carpeta y
 * destacados, abrir, destacar, renombrar y eliminar con confirmación.
 */

import React, { useMemo, useState } from "react"
import * as path from "node:path"
import { Box, Text, useInput, useStdout } from "ink"
import { Fzf } from "fzf"
import type { HistoryItem } from "@ren-code/types"

import { PALETTE, paint, bold, dim } from "./theme"
import { edit, type EditorState } from "./editor"
import { cleanText } from "./text"
import { taskTitle, timeAgo, type TaskHistory } from "../history"

interface Props {
	accent: string
	history: TaskHistory
	workspace: string
	/** Tarea abierta: no se puede eliminar. */
	currentId?: string
	onOpen: (id: string) => void
	/** Esc: vuelve a lo que había (el chat abierto o el inicio). */
	onClose: () => void
	/** C35.03: salir al inicio sin abrir ninguna tarea. */
	onHome: () => void
}

const FILTERS = ["Todas", "Esta carpeta", "Destacados"] as const
const TITLE_MAX = 256
/** Encabezado, búsqueda, "Volver al inicio", ayuda (2), "más" (2), espacios y salto final. */
const CHROME = 11
/** Posición de "Volver al inicio", encima de las tareas. */
const HOME = -1

type Mode = { kind: "list" } | { kind: "delete"; id: string } | { kind: "rename"; id: string; value: EditorState }

export const HistoryScreen: React.FC<Props> = ({ accent, history, workspace, currentId, onOpen, onClose, onHome }) => {
	const { stdout } = useStdout()
	const [items, setItems] = useState<HistoryItem[]>(() => history.getAll())
	const [query, setQuery] = useState("")
	const [filter, setFilter] = useState(0)
	const [cursor, setCursor] = useState(0)
	const [mode, setMode] = useState<Mode>({ kind: "list" })

	const shown = useMemo(() => {
		const base = items.filter((i) => (filter === 1 ? i.workspace === workspace : filter === 2 ? i.isFavorite : true))
		if (!query.trim()) return base
		return new Fzf(base, { selector: (i) => `${i.title ?? ""} ${i.task}` }).find(query.trim()).map((r) => r.item)
	}, [items, query, filter, workspace])

	// Sin resultados queda marcado "Volver al inicio" (HOME).
	const index = Math.min(cursor, shown.length - 1)
	const selected = shown[index] as HistoryItem | undefined
	const size = Math.max(3, Math.min(15, (stdout?.rows ?? 24) - CHROME))

	const change = async (action: Promise<void>) => {
		setMode({ kind: "list" })
		await action
		setItems(history.getAll())
	}

	useInput((input, key) => {
		if (mode.kind === "delete") {
			if (key.return) return void change(history.delete(mode.id))
			if (key.escape) setMode({ kind: "list" })
			return
		}
		if (mode.kind === "rename") {
			if (key.escape) return setMode({ kind: "list" })
			if (key.return) {
				// Vacío = volver al texto original, como en la extensión.
				return void change(history.update(mode.id, { title: mode.value.text.trim() || undefined }))
			}
			const set = (fn: (e: EditorState) => EditorState) => setMode({ ...mode, value: fn(mode.value) })
			if (key.leftArrow) return set(key.ctrl ? edit.wordLeft : edit.left)
			if (key.rightArrow) return set(key.ctrl ? edit.wordRight : edit.right)
			if (key.backspace || key.delete) return set(edit.backspace)
			if (key.ctrl && input === "w") return set(edit.deleteWordBack)
			if (key.ctrl && input === "u") return set(edit.killToStart)
			if (key.ctrl && input === "a") return set(edit.home)
			if (key.ctrl && input === "e") return set(edit.end)
			const text = key.ctrl || key.meta || key.tab ? "" : cleanText(input.replace(/[\r\n]+/g, " "))
			if (text && mode.value.text.length + text.length <= TITLE_MAX) set((e) => edit.insert(e, text))
			return
		}

		if (key.escape) return query ? setQuery("") : onClose()
		if (key.upArrow) return setCursor(Math.max(HOME, index - 1))
		if (key.downArrow) return setCursor(Math.min(shown.length - 1, index + 1))
		if (key.tab) {
			setCursor(0)
			return setFilter((f) => (f + 1) % FILTERS.length)
		}
		if (key.return) return selected ? onOpen(selected.id) : onHome()
		if (key.ctrl && selected) {
			if (input === "f") return void change(history.update(selected.id, { isFavorite: !selected.isFavorite }))
			if (input === "r") {
				const text = taskTitle(selected).slice(0, TITLE_MAX)
				return setMode({ kind: "rename", id: selected.id, value: { text, pos: text.length } })
			}
			// Supr llega como Ctrl+D (keyboard.ts).
			if (input === "d" && selected.id !== currentId) return setMode({ kind: "delete", id: selected.id })
		}
		const search = (value: string) => {
			setQuery(value)
			setCursor(0)
		}
		if (key.backspace || key.delete) return search([...query].slice(0, -1).join(""))
		if (key.ctrl && input === "w") return search(edit.deleteWordBack({ text: query, pos: query.length }).text)
		if (key.ctrl && input === "u") return search("")
		if (input && !key.ctrl && !key.meta) search(query + cleanText(input.replace(/[\r\n]+/g, " ")))
	})

	const start = Math.max(0, Math.min(index - Math.floor(size / 2), shown.length - size))
	const subtasks = mode.kind === "delete" ? history.withSubtasks(mode.id).length - 1 : 0

	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			<Text wrap="truncate-end">
				{bold(accent, "Historial de Tareas")}
				{"  "}
				{FILTERS.map((f, i) => (i === filter ? paint(accent, `[${f}]`) : dim(` ${f} `))).join(" ")}
			</Text>
			<Text wrap="truncate-start">
				{dim("Buscar: ")}
				{paint(PALETTE.user, query)}
				{mode.kind === "list" ? paint(accent, "▏") : ""}
			</Text>
			<Box flexDirection="column" marginTop={1}>
				<Text color={index === HOME ? accent : PALETTE.slate}>{`${index === HOME ? "❯ " : "  "}← Volver al inicio`}</Text>
				{shown.length === 0 && <Text>{dim(items.length === 0 ? "  Aún no hay tareas." : "  Sin resultados.")}</Text>}
				{start > 0 && <Text>{dim(`  ↑ ${start} más`)}</Text>}
				{shown.slice(start, start + size).map((item, i) => {
					const active = start + i === index
					const folder = item.workspace && item.workspace !== workspace ? ` · ${path.basename(item.workspace)}` : ""
					const tag = `${item.parentTaskId ? "Subtarea · " : ""}${item.id === currentId ? "abierta · " : ""}`
					return (
						<Box key={item.id} flexDirection="row">
							<Box flexShrink={1} flexGrow={1} marginRight={2}>
								<Text color={active ? accent : PALETTE.user} wrap="truncate-end">
									{active ? "❯ " : "  "}
									{item.isFavorite ? "★ " : ""}
									{cleanText(taskTitle(item).slice(0, 300))}
								</Text>
							</Box>
							<Box flexShrink={0}>
								<Text>{dim(`${tag}${timeAgo(item.ts)}${folder.slice(0, 24)}`)}</Text>
							</Box>
						</Box>
					)
				})}
				{start + size < shown.length && <Text>{dim(`  ↓ ${shown.length - start - size} más`)}</Text>}
			</Box>
			<Box flexDirection="column" marginTop={1}>
				{mode.kind === "delete" ? (
					<Text color={PALETTE.coral}>
						{`¿Eliminar esta tarea${subtasks ? ` y ${subtasks} subtarea(s)` : ""}? No se puede deshacer; también desaparece de VS Code. Enter: eliminar · Esc: cancelar`}
					</Text>
				) : mode.kind === "rename" ? (
					<Text wrap="truncate-start">
						{bold(accent, "Título: ")}
						{mode.value.text.slice(0, mode.value.pos)}
						{paint(accent, "▏")}
						{mode.value.text.slice(mode.value.pos)}
						{dim("  Enter: guardar · Esc: cancelar")}
					</Text>
				) : (
					<Text color={PALETTE.slateDim}>
						{`Esc: ${query ? "borrar la búsqueda" : currentId ? "volver al chat" : "volver"} · Enter: abrir · escribe para buscar · Tab: filtro · Ctrl+F: destacar · Ctrl+R: renombrar · Supr: eliminar`}
					</Text>
				)}
			</Box>
		</Box>
	)
}
