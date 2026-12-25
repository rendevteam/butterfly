// C35.01 (2026-12-23): menú de comandos.

import { getCommands } from "../../services/command/commands"
import { commandRegexGlobal } from "../../shared/context-mentions"
import { COMMANDS, HELP, matchCommands, menuItems, needsExpansion, parseCommand, slashArgumentHint, slashItems, slashQuery, toEngineText, usableSlashCommands } from "../tui/commands"

const names = (q: string) => matchCommands(q).map((c) => c.name)

describe("comandos", () => {
	it("filtra por comienzo, contenido, alias y parecido", () => {
		expect(names("")).toEqual(COMMANDS.map((c) => c.name))
		expect(names("HI")).toEqual(["history"])
		// /reset pasó a llamarse /home; sigue mandando sobre /reset-all.
		expect(names("reset")).toEqual(["home", "reset-all"])
		expect(names("reset-")).toEqual(["reset-all"])
		expect(names("quit")).toEqual(["exit"])
		expect(names("histroy")).toEqual(["history"])
		expect(names("xyz")).toEqual([])
	})

	it("el menú solo aparece al escribir un comando", () => {
		// Los del CLI y, al final, el acceso a "//".
		expect(menuItems("/")).toHaveLength(COMMANDS.length + 1)
		for (const text of ["", "hola", " /help", "/tmp/a.txt", "/help me", "/he\n"]) expect(menuItems(text), text).toEqual([])
	})

	it("/model se completa y luego ofrece los modelos", () => {
		expect(menuItems("/mod")[0]).toMatchObject({ value: "/model ", run: false })
		const models = ["qwen-7b-chat", "qwen-7b", "llama"]
		expect(menuItems("/model ", models, "llama")[2]).toMatchObject({ value: "/model llama", hint: "actual", run: true })
		// Un id exacto manda sobre los que lo contienen.
		expect(menuItems("/model qwen-7b", models).map((i) => i.label)).toEqual(["qwen-7b", "qwen-7b-chat"])
	})

	it("distingue comandos de mensajes y rutas", () => {
		expect(parseCommand("/QUIT")).toEqual({ name: "exit", arg: "" })
		expect(parseCommand("/model a/b:7b")).toEqual({ name: "model", arg: "a/b:7b" })
		expect(parseCommand("/nada")).toEqual({ name: undefined, arg: "" })
		for (const text of ["/tmp/a.txt", "/tmp revisa la carpeta", "/help me fix this", "hola"]) expect(parseCommand(text), text).toBeUndefined()
	})

	it("la ayuda menciona todos los comandos", () => {
		for (const c of COMMANDS) expect(HELP).toContain(`/${c.name}`)
	})
})

describe("comandos de barra de Butterfly (//)", () => {
	const list = [{ name: "ada" }, { name: "leer-directiva", description: "Comprender" }, { name: "leer-doc", argumentHint: "<tema>" }]
	const pick = (text: string, pos = text.length) => slashItems(text, pos, list)

	it("se abre con // al principio o en medio, no con URLs ni comentarios", () => {
		expect(pick("//")).toHaveLength(3)
		expect(slashQuery("usa //le y sigue", 8)).toBe("le")
		for (const text of ["/", "https://a", "// nota", "a//b", "//ada "]) expect(slashQuery(text, text.length), text).toBeUndefined()
	})

	it("inserta el comando y conserva el resto del texto", () => {
		expect(pick("//direc")[0]).toMatchObject({ value: "//leer-directiva ", pos: 17, run: false })
		expect(pick("usa //ad y sigue", 8)[0]).toMatchObject({ value: "usa //ada y sigue", pos: 9 })
		// Nombre completo: Enter envía.
		expect(pick("//ada")[0].run).toBe(true)
	})

	it("sugiere el argumento", () => {
		expect(slashArgumentHint("//leer-doc ", list)).toContain("<tema>")
		expect(slashArgumentHint("//otro ", list)).toBe("")
	})

	it("entrega al motor una forma que reconoce, sin tocar lo que no es un comando", () => {
		const text = toEngineText("//ada mira https://x.cl //leer-doc\n//TODO y // nota", list)
		expect(text).toBe("/ada mira https://x.cl /leer-doc\n//TODO y // nota")
		expect([...text.matchAll(commandRegexGlobal)].map((m) => m[1])).toEqual(["ada", "leer-doc"])
	})

	it("reconoce lo que el motor debe expandir", () => {
		for (const text of ["/ada", "sigue con /leer-doc y ya", "mira @/src/a.ts"]) expect(needsExpansion(text), text).toBe(true)
		for (const text of ["hola", "lee /tmp/a.txt", "a/b", "yo@correo.cl"]) expect(needsExpansion(text), text).toBe(false)
	})

	it("incluye los integrados del motor", async () => {
		expect(usableSlashCommands(await getCommands("/no-existe")).map((c) => c.name)).toContain("init")
	})
})
