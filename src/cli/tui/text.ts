/**
 * text.ts — texto seguro para dibujar en la terminal (C33.09, 2026-12-23)
 *
 * ink mide cada carácter; lo que la terminal interpreta de otra forma descuadra
 * la línea y deja filas repetidas. `cleanText` deja solo lo que se puede medir:
 *   - tabulación (ink: 1 columna; terminal: hasta 8) → espacios
 *   - códigos ANSI y de control de la salida de comandos → fuera
 *   - `\r` (barras de progreso) → queda lo último escrito en la línea
 */

const TAB = "    "

export function cleanText(s?: string | null): string {
	if (!s) return ""
	// eslint-disable-next-line no-control-regex
	if (!/[\x00-\x09\x0b-\x1f\x7f-\x9f]/.test(s)) return s
	return (
		s
			// eslint-disable-next-line no-control-regex
			.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
			// eslint-disable-next-line no-control-regex
			.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
			// eslint-disable-next-line no-control-regex
			.replace(/\x1b./g, "")
			.replace(/\r+\n/g, "\n")
			.split("\n")
			.map((l) => (l.includes("\r") ? (l.split("\r").filter(Boolean).pop() ?? "") : l))
			.join("\n")
			.replace(/\t/g, TAB)
			// eslint-disable-next-line no-control-regex
			.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, "")
	)
}

/** Ancho aproximado: emoji y CJK ocupan 2 columnas; combinantes, 0. */
export function charWidth(ch: string): number {
	if (/^(?:\p{Mark}|\u200d|\ufe0f)$/u.test(ch)) return 0
	return ch.codePointAt(0)! >= 0x1100 &&
		/\p{Emoji_Presentation}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|[\u{20000}-\u{3fffd}]/u.test(
			ch,
		)
		? 2
		: 1
}
export const textWidth = (s: string): number => [...s].reduce((n, ch) => n + charWidth(ch), 0)
