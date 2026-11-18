/**
 * Input — entrada de texto del usuario (C14)
 *
 * Multi-línea con:
 *   - Enter         → enviar
 *   - Shift+Enter   → nueva línea
 *   - ↑ / ↓         → historial (o moverse entre líneas si hay >1 línea)
 *   - Ctrl+C        → lo gestiona la app (pausar / salir)
 *
 * Slash commands (se procesan en la app): /help /model /clear /reset /exit
 */

import React, { useState, useRef } from "react"
import { Box, Text, useInput } from "ink"
import { PALETTE, paint, bold } from "./theme"

interface Props {
	placeholder: string
	disabled: boolean // bloqueado mientras el agente trabaja
	onSubmit: (text: string) => void
	onExit: () => void
}

interface Cursor {
	line: number
	col: number
}

export const Input: React.FC<Props> = ({ placeholder, disabled, onSubmit, onExit }) => {
	const [lines, setLines] = useState<string[]>([""])
	const [cursorLine, setCursorLine] = useState(0)
	const [history, setHistory] = useState<string[]>([])
	const [histIdx, setHistIdx] = useState(-1)
	const [savedDraft, setSavedDraft] = useState("")
	const cur = useRef<Cursor>({ line: 0, col: 0 })

	const reset = () => {
		setLines([""])
		setCursorLine(0)
		cur.current = { line: 0, col: 0 }
	}

	const submit = (text: string) => {
		const trimmed = text.trim()
		if (!trimmed) {
			reset()
			return
		}
		// slash commands: se pasan tal cual; la app los interpreta.
		if (trimmed.startsWith("/")) {
			if (/^\/(exit|quit)$/.test(trimmed)) {
				onExit()
			} else {
				onSubmit(trimmed)
			}
			reset()
			return
		}
		setHistory((h) => [trimmed, ...h].slice(0, 50))
		setHistIdx(-1)
		setSavedDraft("")
		onSubmit(trimmed)
		reset()
	}

	const newline = () => {
		setLines((ls) => {
			const next = [...ls]
			const c = next[cursorLine]
			const before = c.slice(0, cur.current.col)
			const after = c.slice(cur.current.col)
			next[cursorLine] = before
			next.splice(cursorLine + 1, 0, after)
			return next
		})
		setCursorLine((c) => c + 1)
		cur.current = { line: cursorLine + 1, col: 0 }
	}

	const backspace = () => {
		const c = lines[cursorLine]
		const col = cur.current.col
		if (col > 0) {
			const next = [...lines]
			next[cursorLine] = c.slice(0, col - 1) + c.slice(col)
			setLines(next)
			cur.current.col = col - 1
		} else if (cursorLine > 0) {
			const prev = lines[cursorLine - 1]
			const next = [...lines]
			next[cursorLine - 1] = prev + c
			next.splice(cursorLine, 1)
			setLines(next)
			setCursorLine(cursorLine - 1)
			cur.current = { line: cursorLine - 1, col: prev.length }
		}
	}

	const moveLine = (dir: 1 | -1) => {
		const idx = cursorLine + dir
		if (idx < 0 || idx >= lines.length) return
		cur.current = { line: idx, col: Math.min(cur.current.col, lines[idx].length) }
		setCursorLine(idx)
	}

	const historyPrev = () => {
		if (history.length === 0) return
		if (histIdx === -1) setSavedDraft(lines.join("\n"))
		const idx = Math.min(histIdx + 1, history.length - 1)
		setHistIdx(idx)
		setLines([history[idx]])
		setCursorLine(0)
		cur.current = { line: 0, col: history[idx].length }
	}

	const historyNext = () => {
		if (histIdx === -1) return
		const idx = histIdx - 1
		if (idx < 0) {
			setHistIdx(-1)
			setLines([savedDraft])
			setCursorLine(0)
			return
		}
		setHistIdx(idx)
		setLines([history[idx]])
		setCursorLine(0)
	}

	useInput((input, key) => {
		if (disabled) return
		// Ctrl+C: lo maneja la app (no lo consumo aquí).

		if (key.return) {
			if (key.shift) newline()
			else submit(lines.join("\n"))
			return
		}
		if (key.upArrow) {
			if (lines.length > 1) moveLine(-1)
			else historyPrev()
			return
		}
		if (key.downArrow) {
			if (lines.length > 1) moveLine(1)
			else historyNext()
			return
		}
		if (key.backspace || key.delete) {
			backspace()
			return
		}
		if (input && !key.ctrl && !key.meta && input.length === 1 && input.charCodeAt(0) >= 32) {
			const c = lines[cursorLine]
			const col = cur.current.col
			const next = [...lines]
			next[cursorLine] = c.slice(0, col) + input + c.slice(col)
			setLines(next)
			cur.current.col = col + 1
		}
	})

	const empty = lines.length === 1 && lines[0] === ""

	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			{empty && <Text>{paint(PALETTE.slateDim, placeholder)}</Text>}
			{lines.map((line, i) => {
				const isCursorLine = i === cursorLine
				const prompt = i === 0 ? bold(PALETTE.renavy, "❯") : "  "
				if (!isCursorLine) {
					return (
						<Text key={i}>
							{prompt} {paint(PALETTE.user, line)}
							{i < lines.length - 1 ? "\n" : ""}
						</Text>
					)
				}
				const typed = line.slice(0, cur.current.col)
				const rest = line.slice(cur.current.col)
				return (
					<Text key={i}>
						{prompt} {paint(PALETTE.user, typed)}
						{paint(PALETTE.renavy, "▏")}
						{paint(PALETTE.user, rest)}
					</Text>
				)
			})}
		</Box>
	)
}
