/**
 * live-window.ts — límites del bloque vivo de la TUI (C33.07, 2026-12-23)
 *
 * (La otra causa de restos, líneas más anchas que la terminal, se evita en
 * transcript-row.tsx: el icono no se encoge.)
 *
 * ink redibuja el bloque vivo borrando N líneas hacia arriba. Si ese bloque
 * alcanza la altura de la terminal, ink limpia la pantalla entera (y el
 * scrollback) y pierde la cuenta de líneas: el fotograma siguiente deja restos
 * ("💭 …" repetido). Por eso, mientras una fila está en streaming solo se
 * muestra su final; al asentarse se imprime completa en <Static>.
 */

import { charWidth, textWidth } from "./text"

/**
 * Líneas fijas bajo la fila viva: "trabajando" (2) + input (3) + barra de
 * estado (4) + salto final de ink (1) + encabezado de la fila de prosa (2) + holgura (1).
 */
const CHROME_LINES = 13
const STATUS_BAR_LINES = 4

/** En paneles muy bajos se oculta la barra de estado: la conversación manda. */
export const showStatusBar = (rows: number): boolean => rows >= CHROME_LINES + 1

/** Máximo de líneas de texto de la fila viva. */
export function liveTextLines(rows: number): number {
	return Math.max(1, rows - CHROME_LINES + (showStatusBar(rows) ? 0 : STATUS_BAR_LINES))
}

/** Ajusta una línea por palabras; las palabras más largas que `width` se parten. */
function wrapLine(line: string, width: number): string[] {
	const out: string[] = []
	let cur = ""
	let curW = 0
	for (const token of line.match(/\s+|\S+/g) ?? []) {
		const w = textWidth(token)
		if (curW + w <= width) {
			cur += token
			curW += w
			continue
		}
		if (cur.trim()) out.push(cur.trimEnd())
		cur = ""
		curW = 0
		if (!token.trim()) continue
		for (const ch of token) {
			const cw = charWidth(ch)
			if (curW + cw > width) {
				out.push(cur)
				cur = ""
				curW = 0
			}
			cur += ch
			curW += cw
		}
	}
	out.push(cur.trimEnd())
	return out
}

/** Últimas `maxLines` líneas visuales de `text` (con "…" si se recortó). */
export function tailLines(text: string, width: number, maxLines: number): string {
	const w = Math.max(10, width)
	// Solo interesa el final: no se ajusta el texto entero en cada fotograma.
	const slice = text.slice(-w * (maxLines + 2))
	const lines = slice.split("\n").flatMap((l) => wrapLine(l, w))
	if (lines.length <= maxLines && slice.length === text.length) return text
	const shown = lines.slice(-maxLines)
	if (maxLines > 1) shown[0] = "…"
	return shown.join("\n")
}
