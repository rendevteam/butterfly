/**
 * keyboard.ts — teclado de la TUI (C33.09, 2026-12-23)
 *
 * Una terminal clásica envía lo mismo para Enter y Shift+Enter, y para muchas
 * combinaciones con Ctrl. Aquí se pide a la terminal que las distinga (protocolo
 * de kitty / modifyOtherKeys) y que marque el texto pegado; después se traduce
 * todo a secuencias que ink 5 entiende, una tecla por evento.
 *
 * Las terminales sin soporte ignoran la petición: ahí Shift+Enter no se puede
 * distinguir y quedan Alt+Enter, Ctrl+J o terminar la línea con "\".
 *
 * Teclas resultantes: nueva línea = ESC CR · borrar palabra = Ctrl+W · Supr =
 * Ctrl+D · Ctrl+Supr = Alt+D · Inicio/Fin = Ctrl+A / Ctrl+E.
 */

const ESC = "\x1b"
const NEWLINE = `${ESC}\r`
const DELETE_WORD = "\x17"
const PASTE_START = `${ESC}[200~`
const PASTE_END = `${ESC}[201~`

const ENABLE = `${ESC}[?2004h${ESC}[>1u${ESC}[>4;2m`
const DISABLE = `${ESC}[>4;0m${ESC}[<u${ESC}[?2004l`

const SHIFT = 1
const ALT = 2
const CTRL = 4

/** Teclado numérico en el protocolo de kitty (57399…). */
const KEYPAD = "0123456789./*-+\r="

function fromCode(code: number, mods: number): string {
	if (code >= 57399 && code < 57399 + KEYPAD.length) code = KEYPAD.charCodeAt(code - 57399)
	if (code >= 57417 && code <= 57420) return arrow("DCAB"[code - 57417], mods)
	if (code === 57423) return "\x01"
	if (code === 57424) return "\x05"
	if (code === 57426) return "\x04"
	if (code >= 57344 && code <= 63743) return "" // teclas sin texto (modificadores, multimedia…)
	if (code === 13) return mods & (SHIFT | ALT | CTRL) ? NEWLINE : "\r"
	if (code === 127 || code === 8) return mods & (CTRL | ALT) ? DELETE_WORD : "\x7f"
	if (code === 27) return ESC
	if (code === 9) return mods & SHIFT ? `${ESC}[Z` : "\t"
	const ch = String.fromCodePoint(code)
	if (mods & CTRL) return /^[a-z]$/i.test(ch) ? String.fromCharCode(ch.toLowerCase().charCodeAt(0) & 0x1f) : ""
	if (mods & ALT) return ESC + ch
	return mods & SHIFT ? ch.toUpperCase() : ch
}

/** Ctrl o Alt + flecha se unifican como Ctrl (mover por palabra). */
const arrow = (letter: string, mods: number): string =>
	mods & (CTRL | ALT) ? `${ESC}[1;5${letter}` : `${ESC}[${letter}`

/** Traduce una secuencia CSI completa. "" = se ignora. */
function fromCsi(seq: string): string {
	const body = seq.slice(2, -1)
	const final = seq.slice(-1)
	const params = body.split(";").map((p) => parseInt(p, 10))
	// Los bits altos son Bloq Mayús / Bloq Num: no cuentan.
	const mods = ((params[1] || 1) - 1) & 0b1111
	if (final === "u") return Number.isNaN(params[0]) ? "" : fromCode(params[0], mods)
	if ("ABCD".includes(final)) return arrow(final, mods)
	if (final === "H") return "\x01"
	if (final === "F") return "\x05"
	if (final === "Z") return seq
	if (final !== "~") return ""
	switch (params[0]) {
		case 27: // modifyOtherKeys: CSI 27 ; mods ; código ~
			return params[2] ? fromCode(params[2], mods) : ""
		case 1:
		case 7:
			return "\x01"
		case 4:
		case 8:
			return "\x05"
		case 3:
			return mods & (CTRL | ALT) ? `${ESC}d` : "\x04"
		default:
			return ""
	}
}

/** Divide lo recibido en teclas. Con estado: un pegado puede llegar en varios trozos. */
export function createKeyParser(): (chunk: string) => string[] {
	let pending = ""
	let paste: string | undefined
	// Si la terminal marca los pegados, un salto en medio del texto es un Enter real.
	let marksPaste = false

	// eslint-disable-next-line no-control-regex
	const cleanPaste = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "")

	return (chunk) => {
		const keys: string[] = []
		const push = (k: string) => k && keys.push(k)
		let s = pending + chunk
		pending = ""

		while (s) {
			if (paste !== undefined) {
				const all = paste + s
				const end = all.indexOf(PASTE_END)
				if (end === -1) {
					paste = all
					return keys
				}
				push(cleanPaste(all.slice(0, end)))
				paste = undefined
				s = all.slice(end + PASTE_END.length)
				continue
			}
			if (s.startsWith(PASTE_START)) {
				paste = ""
				marksPaste = true
				s = s.slice(PASTE_START.length)
				if (!s) return keys
				continue
			}
			if (s[0] === ESC) {
				// eslint-disable-next-line no-control-regex
				const csi = /^\x1b\[(?:\[[A-E]|[0-?]*[ -/]*[@-~])/.exec(s)?.[0]
				if (csi) {
					push(csi.startsWith(`${ESC}[[`) ? "" : fromCsi(csi))
					s = s.slice(csi.length)
					continue
				}
				// eslint-disable-next-line no-control-regex
				if (/^\x1b\[[0-?]*[ -/]*$/.test(s)) {
					pending = s // secuencia cortada: sigue en el próximo trozo
					return keys
				}
				// eslint-disable-next-line no-control-regex
				const ss3 = /^\x1bO([A-Z])/.exec(s)
				if (ss3) {
					push("ABCD".includes(ss3[1]) ? `${ESC}[${ss3[1]}` : ss3[1] === "H" ? "\x01" : ss3[1] === "F" ? "\x05" : "")
					s = s.slice(3)
					continue
				}
				const next = s[1]
				if (next === undefined || next === ESC) {
					push(ESC)
					s = s.slice(1)
					continue
				}
				push(next === "\x7f" || next === "\b" ? DELETE_WORD : next === "\n" || next === "\r" ? NEWLINE : ESC + next)
				s = s.slice(2)
				continue
			}
			// Texto con saltos en medio y sin marcas: pegado en una terminal que no las soporta.
			// eslint-disable-next-line no-control-regex
			const run = /^[^\x1b]+/.exec(s)![0]
			// eslint-disable-next-line no-control-regex
			if (!marksPaste && /[^\x00-\x1f\x7f][\r\n]+[^\r\n]/.test(run)) {
				push(cleanPaste(run))
				s = s.slice(run.length)
				continue
			}
			// eslint-disable-next-line no-control-regex
			const text = /^[^\x00-\x1f\x7f]+/.exec(run)?.[0]
			// Retroceso envía DEL (0x7f); BS (0x08) es Ctrl+Retroceso.
			push(text ?? (run[0] === "\b" ? DELETE_WORD : run[0]))
			s = s.slice(text?.length ?? 1)
		}
		return keys
	}
}

/**
 * Activa el teclado extendido en `stdin` y devuelve la función que lo restaura.
 * ink lee con `stdin.read()` hasta null. Se le entrega una tecla por ciclo: así cada
 * una se procesa con la pantalla ya actualizada por la anterior.
 * `RENCLI_KEYBOARD=basic` lo deja como en una terminal clásica.
 */
export function installKeyboard(stdin: NodeJS.ReadStream, stdout: NodeJS.WriteStream, beforeExit?: () => Promise<void>): () => void {
	const extended = process.env.RENCLI_KEYBOARD !== "basic"
	const parse = createKeyParser()
	const queue: string[] = []
	const original = stdin.read
	let delivered = false
	stdin.read = function (size?: number) {
		if (delivered && queue.length > 0) {
			delivered = false
			setImmediate(() => stdin.emit("readable"))
			return null
		}
		while (queue.length === 0) {
			const chunk = original.call(stdin, size)
			if (chunk === null) {
				delivered = false
				return null
			}
			queue.push(...parse(String(chunk)))
		}
		delivered = true
		return queue.shift()
	} as typeof stdin.read
	if (extended) stdout.write(ENABLE)

	let active = true
	const restore = () => {
		if (!active) return
		active = false
		stdin.read = original
		if (extended) stdout.write(DISABLE)
	}
	process.once("exit", restore)
	// Una señal no dispara "exit" por sí sola, y la terminal quedaría en modo extendido.
	for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]] as const) {
		process.once(signal, () => {
			// C33.10: cerrar la terminal (SIGHUP) guarda la tarea y detiene sus comandos.
			const limit = new Promise<void>((r) => setTimeout(r, 4000))
			void Promise.race([beforeExit?.().catch(() => {}), limit]).then(() => process.exit(code))
		})
	}
	return restore
}
