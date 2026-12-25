// C33.09 (2026-12-23): teclado extendido, edición de texto y texto seguro para dibujar.

import { EventEmitter } from "node:events"

import { createKeyParser, installKeyboard } from "../tui/keyboard"
import { edit, moveVertical, viewport, visualLines, type EditorState } from "../tui/editor"
import { cleanText } from "../tui/text"

const keys = (...chunks: string[]) => {
	const parse = createKeyParser()
	return chunks.flatMap(parse)
}
const at = (s: string): EditorState => ({ text: s.replace("|", ""), pos: s.indexOf("|") })
const show = (e: EditorState) => e.text.slice(0, e.pos) + "|" + e.text.slice(e.pos)

describe("teclado", () => {
	it("distingue Shift+Enter de Enter en ambos protocolos", () => {
		expect(keys("\r", "\x1b[13u")).toEqual(["\r", "\r"])
		expect(keys("\x1b[13;2u", "\x1b[27;2;13~", "\x1b\r")).toEqual(["\x1b\r", "\x1b\r", "\x1b\r"])
	})
	it("Ctrl+Retroceso borra palabra; Retroceso, un carácter; Supr, hacia delante", () => {
		expect(keys("\x1b[127;5u", "\x1b[27;5;127~", "\b", "\x1b\x7f", "\x17")).toEqual(Array(5).fill("\x17"))
		expect(keys("\x7f", "\x1b[127u")).toEqual(["\x7f", "\x7f"])
		expect(keys("\x1b[3~", "\x1b[3;5~")).toEqual(["\x04", "\x1bd"])
	})
	it("Ctrl+C y Esc siguen llegando, también con Bloq Num activo", () => {
		expect(keys("\x03", "\x1b[99;5u", "\x1b[99;133u")).toEqual(["\x03", "\x03", "\x03"])
		expect(keys("\x1b", "\x1b[27u")).toEqual(["\x1b", "\x1b"])
	})
	it("separa las teclas que llegan juntas y une las secuencias cortadas", () => {
		expect(keys("ab\x7f\x1b[A\r")).toEqual(["ab", "\x7f", "\x1b[A", "\r"])
		expect(keys("\x1b[13;", "2u")).toEqual(["\x1b\r"])
	})
	it("un pegado es un solo texto, aunque llegue en trozos, y nunca envía", () => {
		expect(keys("\x1b[200~uno\r\nd", "os\r\x1b[20", "1~x")).toEqual(["uno\ndos\n", "x"])
		expect(keys("uno\rdos\r")).toEqual(["uno\ndos\n"])
	})
	it("activa el modo extendido y lo restaura una sola vez", () => {
		const chunks = ["a\x7f"]
		const stdin = Object.assign(new EventEmitter(), { read: () => chunks.shift() ?? null }) as any
		let out = ""
		const original = stdin.read
		const restore = installKeyboard(stdin, { write: (s: string) => (out += s) } as any)
		expect(out).toContain("\x1b[>1u")
		// Una tecla por ciclo.
		expect([stdin.read(), stdin.read(), stdin.read(), stdin.read()]).toEqual(["a", null, "\x7f", null])
		restore()
		restore()
		expect(out.split("\x1b[<u")).toHaveLength(2)
		expect(stdin.read).toBe(original)
	})
})

describe("edición", () => {
	it.each([
		["uno dos|", "uno |"],
		["uno dos  |", "uno |"],
		["año_1, |fin", "año_1|fin"],
		["uno\n|", "uno|"],
		["|x", "|x"],
	])("borrar palabra: %j → %j", (a, b) => expect(show(edit.deleteWordBack(at(a)))).toBe(b))

	it("borra y salta emojis compuestos de una vez", () => {
		expect(show(edit.backspace(at("a👨‍👩‍👧|")))).toBe("a|")
		expect(show(edit.right(at("|🚀b")))).toBe("🚀|b")
	})
	it("inicio, fin y borrado actúan sobre la línea del cursor", () => {
		expect(show(edit.home(at("uno\ndo|s\ntres")))).toBe("uno\n|dos\ntres")
		expect(show(edit.end(at("uno\nd|os\ntres")))).toBe("uno\ndos|\ntres")
		expect(show(edit.killToStart(at("uno\ndo|s")))).toBe("uno\n|s")
		expect(show(edit.killToEnd(at("un|o\ndos")))).toBe("un|\ndos")
		expect(show(edit.home(at("|\nuno")))).toBe("|\nuno")
	})
	it("↑/↓ recorren líneas ajustadas y avisan en los extremos", () => {
		const e = at("hola mundo feliz|")
		expect(visualLines(e.text, 11).map((l) => e.text.slice(l.start, l.end))).toEqual(["hola mundo ", "feliz"])
		const up = moveVertical(e, -1, 11)!
		expect(show(up)).toBe("hola |mundo feliz")
		expect(moveVertical(up, -1, 11)).toBeUndefined()
	})
	it("un texto largo muestra solo las líneas junto al cursor", () => {
		const text = Array.from({ length: 40 }, (_, i) => `l${i}`).join("\n")
		const v = viewport({ text, pos: text.length }, 40, 5)
		expect(v.lines).toHaveLength(5)
		expect(v.hiddenAbove).toBe(35)
		expect(v.lines[4]).toMatchObject({ before: "l39", cursor: true })
	})
})

describe("texto seguro", () => {
	it("quita lo que ink y la terminal miden distinto", () => {
		expect(cleanText("\ta\x1b[32mok\x1b[0m\x07")).toBe("    aok")
		expect(cleanText("10%\r50%\r100%\r\nfin")).toBe("100%\nfin")
		expect(cleanText("\x1b]8;;http://x\x07enlace\x1b]8;;\x07 ✅")).toBe("enlace ✅")
	})
})
