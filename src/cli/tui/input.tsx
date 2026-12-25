/**
 * Input — entrada de texto del usuario (C14, C33.09)
 *
 *   Enter                      enviar
 *   Shift+Enter                nueva línea (también Alt+Enter, Ctrl+J o "\" + Enter)
 *   Ctrl+Retroceso, Ctrl+W     borrar la palabra anterior (Alt+Retroceso igual)
 *   Ctrl+Supr                  borrar la palabra siguiente
 *   ← / →, Ctrl+← / Ctrl+→     moverse por caracteres / por palabras
 *   Inicio / Fin, Ctrl+A / E   inicio / fin de línea
 *   Ctrl+U / Ctrl+K            borrar hasta el inicio / el final de la línea
 *   ↑ / ↓                      moverse entre líneas; en los extremos, historial
 *   Con sugerencias (pregunta del agente) y el campo vacío: ↑/↓ eligen, Enter responde
 *   "/"                        menú de comandos: ↑/↓ eligen, Enter acepta, Tab completa, Esc cierra
 *   "//"                       comandos de barra de Butterfly; también en medio del texto
 *   ↑ con el campo vacío        recupera el último mensaje en cola, para editarlo (C35.05)
 *   Ctrl+C                     lo gestiona la app (interrumpir / salir)
 *
 * La edición está en editor.ts y la traducción de teclas en keyboard.ts.
 */

import React, { useEffect, useState } from "react"
import { Box, Text, useInput, useStdout } from "ink"
import { describeConnectionError } from "../providers"
import { PALETTE, paint, bold, dim } from "./theme"
import { CommandMenu, menuLines } from "./command-menu"
import { menuItems, modelQuery, slashArgumentHint, slashItems, slashQuery, type SlashCommand } from "./commands"
import { edit, keyEdit, moveVertical, viewport, type EditorState } from "./editor"

interface Props {
	placeholder: string
	onSubmit: (text: string) => void
	/** C35.01: modelos del proveedor, para el menú de /model. */
	listModels?: () => Promise<string[]>
	currentModel?: string
	/** C35.04: comandos de barra de Butterfly, para el menú de "//". */
	listSlashCommands?: () => Promise<SlashCommand[]>
	/** C35.01: opciones visibles del menú de comandos. */
	menuSize?: number
	/** C35.01: el menú se abrió o cerró (la app le hace sitio). */
	onMenuChange?: (open: boolean) => void
	/** C35.05: retira de la cola el último mensaje y lo devuelve. */
	onRecallQueued?: () => string | undefined
	/** C35.05: texto que vuelve al campo (lo que quedó en cola al interrumpir). */
	restored?: string
	onRestored?: () => void
	/** C35.05: líneas que ocupa de más respecto del campo vacío. */
	onExtraLines?: (lines: number) => void
	/** C33.01: color del agente para el prompt y el cursor. */
	accent?: string
	/** C33.08: respuestas sugeridas a la pregunta pendiente. */
	suggestions?: string[]
	/** C33.09: líneas visibles; un texto más largo se desplaza con el cursor. */
	maxLines?: number
}

const NO_SUGGESTIONS: string[] = []
/**
 * C35.01: el estado del menú viaja con el texto. Mover el cursor lo conserva; cualquier
 * edición crea otro objeto y lo descarta (vuelve a abrirse, en la primera opción).
 */
interface InputState extends EditorState {
	/** Cerrado con Esc, o texto recuperado del historial. */
	menuClosed?: boolean
	menuIndex?: number
}
const EMPTY: InputState = { text: "", pos: 0 }
const HISTORY_MAX = 50

export const Input: React.FC<Props> = ({
	placeholder,
	onSubmit,
	listModels,
	currentModel,
	listSlashCommands,
	menuSize = 8,
	onMenuChange,
	onRecallQueued,
	restored,
	onRestored,
	onExtraLines,
	accent = PALETTE.renavy,
	suggestions = NO_SUGGESTIONS,
	maxLines = 10,
}) => {
	const { stdout } = useStdout()
	const [state, setState] = useState<InputState>(EMPTY)
	const [history, setHistory] = useState<string[]>([])
	const [histIdx, setHistIdx] = useState(-1)
	const [draft, setDraft] = useState("")
	const [choice, setChoice] = useState(0)
	useEffect(() => setChoice(0), [suggestions])
	useEffect(() => {
		if (!restored) return
		setState((s) => {
			const text = [restored, s.text].filter(Boolean).join("\n\n")
			return { text, pos: text.length, menuClosed: true }
		})
		onRestored?.()
	}, [restored, onRestored])

	// ── Menú de comandos (C35.01) ─────────────────────────────────────────────
	const [models, setModels] = useState<{ list?: string[]; error?: string }>({})
	const wantsModel = !state.menuClosed && modelQuery(state.text) !== undefined
	useEffect(() => {
		if (!wantsModel || !listModels) return
		let active = true
		setModels({})
		listModels().then(
			(list) => active && setModels({ list }),
			(e) => active && setModels({ error: describeConnectionError(e) }),
		)
		return () => {
			active = false
		}
	}, [wantsModel, listModels])
	// C35.04: se releen cada vez que se abre, para ver los recién creados.
	const [slash, setSlash] = useState<SlashCommand[]>()
	const wantsSlash = !state.menuClosed && slashQuery(state.text, state.pos) !== undefined
	useEffect(() => {
		if (!wantsSlash || !listSlashCommands) return
		let active = true
		listSlashCommands().then(
			(list) => active && setSlash(list),
			() => active && setSlash([]),
		)
		return () => {
			active = false
		}
	}, [wantsSlash, listSlashCommands])
	const items =
		state.menuClosed
			? []
			: wantsSlash
				? slashItems(state.text, state.pos, slash ?? [])
				: menuItems(state.text, models.list, currentModel)
	const itemIndex = Math.max(0, Math.min(state.menuIndex ?? 0, items.length - 1))
	const item = items[itemIndex]
	const notice =
		(!wantsModel && !wantsSlash) || items.length > 0
			? undefined
			: wantsSlash
				? slash
					? "ningún comando de barra coincide"
					: "cargando comandos…"
				: models.error
				? `escribe el id y pulsa Enter · no hay lista: ${models.error}`
				: models.list
					? "ningún modelo coincide: Enter usa el id escrito"
					: "cargando modelos…"
	const menuOpen = items.length > 0 || !!notice
	useEffect(() => onMenuChange?.(menuOpen), [menuOpen, onMenuChange])
	/** Lo que falta del comando elegido, atenuado tras el cursor. */
	const ghost =
		item && state.pos === state.text.length && item.value.startsWith(state.text)
			? item.value.slice(state.text.length)
			: state.pos === state.text.length
				? slashArgumentHint(state.text, slash ?? [])
				: ""

	const empty = state.text === ""
	const choosing = empty && suggestions.length > 0
	// Margen (1) + "❯ " (2) + cursor (1).
	const width = Math.max(10, (stdout?.columns ?? 80) - 4)

	const submit = (value = state.text) => {
		const text = value.trim()
		setState(EMPTY)
		setHistIdx(-1)
		if (!text) return
		setHistory((h) => [text, ...h.filter((x) => x !== text)].slice(0, HISTORY_MAX))
		onSubmit(text)
	}

	const recall = (idx: number) => {
		if (idx >= history.length || idx < -1) return
		if (histIdx === -1) setDraft(state.text)
		const text = idx === -1 ? draft : history[idx]
		setHistIdx(idx)
		setState({ text, pos: text.length, menuClosed: true })
	}

	useInput((input, key) => {
		if (choosing) {
			const n = suggestions.length
			if (key.upArrow) return setChoice((c) => (c - 1 + n) % n)
			if (key.downArrow || key.tab) return setChoice((c) => (c + 1) % n)
			if (key.return) return onSubmit(suggestions[choice] ?? suggestions[0])
		}

		if (item) {
			const n = items.length
			const move = (d: number) => setState({ ...state, menuIndex: (itemIndex + d + n) % n })
			if (key.upArrow) return move(-1)
			if (key.downArrow) return move(1)
			if (key.tab || (key.return && !item.run)) return setState({ text: item.value, pos: item.pos ?? item.value.length })
			if (key.return) return submit(item.value.trim())
		}
		if (menuOpen && key.escape) return setState({ ...state, menuClosed: true })

		if (key.return) {
			// "\" al final de la línea: continúa en la siguiente (vale en cualquier terminal).
			if (state.text[state.pos - 1] === "\\") return setState(edit.insert(edit.backspace(state), "\n"))
			return submit()
		}
		if (key.upArrow || key.downArrow) {
			const dir = key.upArrow ? -1 : 1
			if (key.upArrow && empty) {
				const text = onRecallQueued?.()
				if (text) return setState({ text, pos: text.length, menuClosed: true })
			}
			const moved = moveVertical(state, dir, width)
			if (moved) return setState(moved)
			return recall(histIdx - dir)
		}
		const change = keyEdit(input, key)
		if (change) setState(change)
	})

	// C35.04: con el menú abierto en un texto largo, el campo cede sus líneas al menú.
	const view = viewport(state, width, menuOpen ? Math.min(maxLines, menuSize < 6 ? 1 : 3) : maxLines)
	const extraLines = view.lines.length - 1 + Number(view.hiddenAbove > 0) + Number(view.hiddenBelow > 0)
	const visibleItems = Math.max(1, menuSize - extraLines)
	const extra =
		extraLines + (empty ? 0 : -1) + (menuOpen ? menuLines(items.length, itemIndex, visibleItems, !!notice) : 0)
	useEffect(() => onExtraLines?.(Math.max(0, extra)), [extra, onExtraLines])
	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			{suggestions.length > 0 && !menuOpen && (
				<Box flexDirection="column" marginBottom={1}>
					{suggestions.map((s, i) => {
						const active = choosing && i === choice
						return (
							<Box key={i} flexDirection="row">
								<Box flexShrink={0}>
									<Text color={active ? accent : PALETTE.slate}>{active ? "❯ " : "  "}</Text>
								</Box>
								<Box flexGrow={1} flexShrink={1} flexBasis={0}>
									{/* En paneles bajos, una línea por opción (el bloque vivo debe caber). */}
									<Text color={active ? accent : PALETTE.slate} wrap={(stdout?.rows ?? 24) >= 24 ? "wrap" : "truncate-end"}>
										{s.replace(/\s+/g, " ").trim()}
									</Text>
								</Box>
							</Box>
						)
					})}
				</Box>
			)}
			{empty && (
				<Text color={PALETTE.slateDim} wrap="truncate-end">
					{placeholder}
				</Text>
			)}
			{view.hiddenAbove > 0 && <Text color={PALETTE.slateDim}>{`  ↑ ${view.hiddenAbove} líneas más`}</Text>}
			{view.lines.map((l, i) => (
				<Text key={i} wrap="truncate-end">
					{l.first ? bold(accent, "❯") : " "} {l.before && paint(PALETTE.user, l.before)}
					{l.cursor && paint(accent, "▏")}
					{l.after && paint(PALETTE.user, l.after)}
					{l.cursor && ghost && dim(ghost)}
				</Text>
			))}
			{view.hiddenBelow > 0 && <Text color={PALETTE.slateDim}>{`  ↓ ${view.hiddenBelow} líneas más`}</Text>}
			{menuOpen && (
				<CommandMenu items={items} index={itemIndex} size={visibleItems} accent={accent} notice={notice} />
			)}
		</Box>
	)
}
