/**
 * TUI theme — RenCode CLI (C14)
 *
 * Paleta de marca + helpers de color para la terminal. Respeto a `NO_COLOR`
 * y a terminales no-TTY: si no hay color, los helpers devuelven el texto plano.
 */

export const PALETTE = {
	renavy: "#3b82f6", // azul de marca (Ren)
	ren: "#2563eb",
	mint: "#10b981", // éxito / completado
	coral: "#f43f5e", // error
	amber: "#f59e0b", // aviso / pausado
	cyan: "#22d3ee", // info / tools
	violet: "#8b5cf6", // reasoning
	slate: "#64748b", // muted
	slateDim: "#475569",
	border: "#334155",
	user: "#e2e8f0",
} as const

export type Color = (typeof PALETTE)[keyof typeof PALETTE]

/** false con NO_COLOR o sin terminal. */
export const colorEnabled =
	process.stdout.isTTY && !process.env.NO_COLOR && process.env.FORCE_COLOR !== "0"

/**
 * Aplica color si está habilitado, si no devuelve el texto tal cual.
 * Solo para textos de UNA línea: ink no conserva este color al ajustar líneas.
 * Para texto largo usar `<Text color={…}>` (C33.07). Cada helper cierra solo lo
 * que abre, para poder ir dentro de un `<Text color>`.
 */
export const paint = (color: Color | string, s: string): string =>
	colorEnabled ? `\x1b[38;2;${toRgb(color)}m${s}\x1b[39m` : s

/** pinta solo si la cadena no está vacía (evita ANSI sueltos) */
export const maybePaint = (color: Color | string, s: string): string =>
	s === "" ? s : paint(color, s)

/** bold + color */
export const bold = (color: Color | string, s: string): string =>
	colorEnabled ? `\x1b[1m\x1b[38;2;${toRgb(color)}m${s}\x1b[39m\x1b[22m` : s

/** dim (texto atenuado) */
export const dim = (s: string): string => (colorEnabled ? `\x1b[2m${s}\x1b[22m` : s)

/**
 * Convierte un color hex (#rrggbb) a los parámetros numéricos de ANSI-24bit
 * formateados como "R,G,B" para el escape `\x1b[38;2;R;G;Bm`.
 */
function toRgb(color: string): string {
	const hex = color.replace("#", "")
	const r = parseInt(hex.slice(0, 2), 16)
	const g = parseInt(hex.slice(2, 4), 16)
	const b = parseInt(hex.slice(4, 6), 16)
	return `${r};${g};${b}`
}
