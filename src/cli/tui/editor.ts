/**
 * editor.ts — edición de texto del input (C33.09, 2026-12-23). Lógica pura, sin ink.
 */

import { charWidth, cleanText } from "./text"

export interface EditorState {
	text: string
	/** Índice del cursor en `text`. */
	pos: number
}

const WORD = "\\p{L}\\p{N}\\p{M}_"
// Una palabra (o un grupo de signos) con los espacios que la siguen; o espacios; o un salto.
const WORD_BEFORE = new RegExp(`(?:(?:[${WORD}]+|[^\\s${WORD}]+)[^\\S\\n]*|[^\\S\\n]+|\\n)$`, "u")
const WORD_AFTER = new RegExp(`^(?:[^\\S\\n]*(?:[${WORD}]+|[^\\s${WORD}]+)|[^\\S\\n]+|\\n)`, "u")

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" })
/** Largo del carácter visible anterior/siguiente (un emoji compuesto cuenta como uno). */
const lastLen = (s: string): number => [...segmenter.segment(s.slice(-32))].pop()?.segment.length ?? 0
const firstLen = (s: string): number => segmenter.segment(s.slice(0, 32))[Symbol.iterator]().next().value?.segment.length ?? 0

const before = (e: EditorState) => e.text.slice(0, e.pos)
const after = (e: EditorState) => e.text.slice(e.pos)
const removeBefore = (e: EditorState, n: number): EditorState => ({
	text: e.text.slice(0, e.pos - n) + after(e),
	pos: e.pos - n,
})
const removeAfter = (e: EditorState, n: number): EditorState => ({ text: before(e) + e.text.slice(e.pos + n), pos: e.pos })

export const wordBefore = (s: string): number => WORD_BEFORE.exec(s)?.[0].length ?? 0
const wordAfter = (s: string): number => WORD_AFTER.exec(s)?.[0].length ?? 0
const lineStart = (e: EditorState) => before(e).lastIndexOf("\n") + 1
const lineEnd = (e: EditorState) => {
	const i = e.text.indexOf("\n", e.pos)
	return i === -1 ? e.text.length : i
}

export const edit = {
	insert: (e: EditorState, s: string): EditorState => ({ text: before(e) + s + after(e), pos: e.pos + s.length }),
	backspace: (e: EditorState) => removeBefore(e, lastLen(before(e))),
	deleteForward: (e: EditorState) => removeAfter(e, firstLen(after(e))),
	deleteWordBack: (e: EditorState) => removeBefore(e, wordBefore(before(e))),
	deleteWordForward: (e: EditorState) => removeAfter(e, wordAfter(after(e))),
	killToStart: (e: EditorState) => removeBefore(e, e.pos === 0 ? 0 : e.pos - lineStart(e) || 1),
	killToEnd: (e: EditorState) => removeAfter(e, lineEnd(e) - e.pos || (e.pos < e.text.length ? 1 : 0)),
	left: (e: EditorState): EditorState => ({ ...e, pos: e.pos - lastLen(before(e)) }),
	right: (e: EditorState): EditorState => ({ ...e, pos: e.pos + firstLen(after(e)) }),
	wordLeft: (e: EditorState): EditorState => ({ ...e, pos: e.pos - wordBefore(before(e)) }),
	wordRight: (e: EditorState): EditorState => ({ ...e, pos: e.pos + wordAfter(after(e)) }),
	home: (e: EditorState): EditorState => ({ ...e, pos: lineStart(e) }),
	end: (e: EditorState): EditorState => ({ ...e, pos: lineEnd(e) }),
}

interface EditKey {
	leftArrow: boolean
	rightArrow: boolean
	backspace: boolean
	delete: boolean
	ctrl: boolean
	meta: boolean
	tab: boolean
	escape: boolean
}

/** Edición que corresponde a una tecla (o a un texto pegado); undefined si no edita. */
export function keyEdit(input: string, key: EditKey): ((e: EditorState) => EditorState) | undefined {
	if (key.leftArrow) return key.ctrl ? edit.wordLeft : edit.left
	if (key.rightArrow) return key.ctrl ? edit.wordRight : edit.right
	if (key.backspace || key.delete) return edit.backspace
	if (key.ctrl)
		return {
			w: edit.deleteWordBack,
			d: edit.deleteForward,
			a: edit.home,
			e: edit.end,
			u: edit.killToStart,
			k: edit.killToEnd,
		}[input]
	if (key.meta) return { d: edit.deleteWordForward, b: edit.wordLeft, f: edit.wordRight }[input]
	if (key.tab || key.escape || !input) return undefined
	// ESC CR (nueva línea) llega como "\r".
	// eslint-disable-next-line no-control-regex
	const text = input.replace(/\r\n?/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "")
	return text ? (e) => edit.insert(e, text) : undefined
}

export interface VisualLine {
	start: number
	end: number
}

/** Líneas visuales: respeta los saltos y ajusta por palabras a `width` columnas. */
export function visualLines(text: string, width: number): VisualLine[] {
	const out: VisualLine[] = []
	let start = 0
	for (const line of text.split("\n")) {
		let from = start
		let w = 0
		let lastBreak = -1
		let i = start
		for (const ch of line) {
			const cw = ch === "\t" ? 4 : charWidth(ch)
			if (w + cw > width && i > from) {
				const cut = lastBreak > from ? lastBreak : i
				out.push({ start: from, end: cut })
				from = cut
				w = [...text.slice(from, i)].reduce((n, c) => n + (c === "\t" ? 4 : charWidth(c)), 0)
				lastBreak = -1
			}
			w += cw
			i += ch.length
			if (ch === " " || ch === "\t") lastBreak = i
		}
		out.push({ start: from, end: start + line.length })
		start += line.length + 1
	}
	return out
}

/** Índice de la línea visual donde está el cursor. */
export function cursorLine(lines: VisualLine[], pos: number): number {
	for (let i = lines.length - 1; i >= 0; i--) if (lines[i].start <= pos) return i
	return 0
}

/** Mueve el cursor una línea visual; undefined si ya está en el borde (→ historial). */
export function moveVertical(e: EditorState, dir: 1 | -1, width: number): EditorState | undefined {
	const lines = visualLines(e.text, width)
	const i = cursorLine(lines, e.pos)
	const target = lines[i + dir]
	if (!target) return undefined
	let pos = Math.min(target.start + (e.pos - lines[i].start), target.end)
	// El final de una línea ajustada es el comienzo de la siguiente: quedarse en esta.
	if (pos === target.end && lines[i + dir + 1]?.start === pos && pos > target.start) pos -= lastLen(e.text.slice(0, pos))
	return { ...e, pos }
}

export interface InputView {
	lines: Array<{ before: string; after: string; cursor: boolean; first: boolean }>
	hiddenAbove: number
	hiddenBelow: number
}

/** Lo que se dibuja: hasta `maxLines` líneas alrededor del cursor. */
export function viewport(e: EditorState, width: number, maxLines: number): InputView {
	const all = visualLines(e.text, width)
	const cur = cursorLine(all, e.pos)
	const n = Math.max(1, maxLines)
	const start = Math.max(0, Math.min(cur - Math.floor(n / 2), all.length - n))
	const shown = all.slice(start, start + n)
	return {
		lines: shown.map((l, i) => {
			const isCursor = start + i === cur
			const split = isCursor ? e.pos : l.end
			return {
				before: cleanText(e.text.slice(l.start, split)),
				after: cleanText(e.text.slice(split, l.end)),
				cursor: isCursor,
				first: start + i === 0,
			}
		}),
		hiddenAbove: start,
		hiddenBelow: all.length - start - shown.length,
	}
}
