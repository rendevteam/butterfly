/**
 * commands.ts — comandos de la TUI y su menú (C35.01, 2026-12-23). Lógica pura, sin ink.
 *
 * Única lista de comandos: de aquí salen el menú, /help y `--help`. Para añadir uno:
 * una entrada en COMMANDS y su `case` en app.tsx.
 *
 * C35.04: "//" ofrece los comandos de barra de Butterfly (~/.butterfly/commands, los del
 * proyecto y los integrados). Los descubre y expande el motor, igual que en VS Code: el CLI
 * solo los lista y le entrega "/nombre".
 */

export type CommandName = "history" | "continue" | "model" | "home" | "settings" | "clear" | "help" | "reset-all" | "exit"

export interface Command {
	name: CommandName
	description: string
	aliases?: string[]
	/** Argumento, para la ayuda. El menú ofrece sus valores en lugar de ejecutar. */
	arg?: string
}

/** Por frecuencia de uso: con "/" y Enter se ejecuta el primero, que debe ser inofensivo. */
export const COMMANDS: Command[] = [
	{ name: "history", description: "historial de tareas (también las de VS Code)", aliases: ["resume"] },
	{ name: "continue", description: "continuar la última tarea de esta carpeta" },
	{ name: "home", description: "volver al inicio (la tarea queda guardada)", aliases: ["reset", "new", "inicio", "menu"] },
	{ name: "model", description: "cambiar de modelo", arg: "<id>" },
	{ name: "settings", description: "identidad, instrucciones, modelo, contexto y razonamiento", aliases: ["config", "ajustes"] },
	{ name: "clear", description: "limpiar la pantalla" },
	{ name: "help", description: "comandos y teclado" },
	{ name: "reset-all", description: "comenzar desde 0 (vuelve al asistente)" },
	{ name: "exit", description: "salir", aliases: ["quit"] },
]

export const usage = (c: Command): string => `/${c.name}${c.arg ? ` ${c.arg}` : ""}`

export interface MenuItem {
	/** Texto completo que queda en el campo al elegirlo. */
	value: string
	label: string
	hint: string
	/** false: elegirlo solo completa el texto (falta el argumento). */
	run: boolean
	/** Posición del cursor tras completar; por defecto, el final. */
	pos?: number
}

/** Comando de barra de Butterfly (un .md). */
export interface SlashCommand {
	name: string
	description?: string
	argumentHint?: string
}

/** Ediciones para pasar de `a` a `b`; intercambiar dos letras vecinas cuenta como una. */
function distance(a: string, b: string): number {
	const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
	for (let j = 0; j <= b.length; j++) d[0][j] = j
	for (let i = 1; i <= a.length; i++)
		for (let j = 1; j <= b.length; j++) {
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
		}
	return d[a.length][b.length]
}

interface Named {
	name: string
	aliases?: string[]
}
const names = (c: Named): string[] => [c.name, ...(c.aliases ?? [])]

/** Exacto, por comienzo, por contenido y, si no hay nada, por parecido ("histroy"). */
export const matchCommands = (query: string): Command[] => matchNamed(COMMANDS, query)

function matchNamed<T extends Named>(list: T[], query: string): T[] {
	const q = query.toLowerCase()
	const rank = (c: T) => {
		const all = names(c).map((n) => n.toLowerCase())
		if (all.includes(q)) return 0
		if (all[0].startsWith(q)) return 1
		if (all.some((n) => n.startsWith(q))) return 2
		return all.some((n) => n.includes(q)) ? 3 : 9
	}
	const found = list.filter((c) => rank(c) < 9).sort((a, b) => rank(a) - rank(b))
	if (found.length > 0 || q.length < 4) return found
	return list.filter((c) => names(c).some((n) => distance(q, n.toLowerCase()) <= 2))
}

/** El campo está pidiendo el modelo ("/model algo"). */
export const modelQuery = (text: string): string | undefined => /^\/model +([^\n]*)$/i.exec(text)?.[1].trim()

/** Opciones para lo escrito; vacío si no es un comando. */
export function menuItems(text: string, models: string[] = [], currentModel?: string): MenuItem[] {
	const model = modelQuery(text)
	if (model !== undefined) {
		const q = model.toLowerCase()
		return models
			.filter((m) => m.toLowerCase().includes(q))
			.sort((a, b) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q))
			.map((m) => ({ value: `/model ${m}`, label: m, hint: m === currentModel ? "actual" : "", run: true }))
	}
	const query = /^\/([\p{L}-]*)$/u.exec(text)?.[1]
	if (query === undefined) return []
	const items = matchCommands(query).map((c) => ({
		value: `/${c.name}${c.arg ? " " : ""}`,
		label: usage(c),
		hint: c.description,
		run: !c.arg,
	}))
	return query ? items : [...items, { value: "//", label: "//", hint: SLASH_HINT, run: false }]
}

// ── Comandos de barra de Butterfly (C35.04) ──────────────────────────────────

const SLASH_HINT = "comandos de barra de Butterfly (los mismos de VS Code)"
/** Nombres que el motor reconoce (commandRegexGlobal en shared/context-mentions.ts). */
const INVOCABLE = /^[\w.-]+$/

export const usableSlashCommands = (list: SlashCommand[]): SlashCommand[] =>
	list.filter((c) => INVOCABLE.test(c.name)).sort((a, b) => a.name.localeCompare(b.name))

/** Lo escrito tras "//" en el cursor, al principio o en medio del mensaje. */
export function slashQuery(text: string, pos: number): string | undefined {
	if (!/^(\s|$)/.test(text.slice(pos))) return undefined
	return /(?:^|\s)\/\/([\p{L}\d_.-]*)$/u.exec(text.slice(0, pos))?.[1]
}

/** Elegir inserta el comando (se le puede añadir texto); con el nombre completo, Enter envía. */
export function slashItems(text: string, pos: number, list: SlashCommand[]): MenuItem[] {
	const query = slashQuery(text, pos)
	if (query === undefined) return []
	const head = text.slice(0, pos - query.length)
	const tail = text.slice(pos)
	return matchNamed(list, query).map((c) => ({
		value: `${head}${c.name}${tail || " "}`,
		pos: head.length + c.name.length + (tail ? 0 : 1),
		label: `//${c.name}`,
		hint: (c.description ?? "").replace(/\s+/g, " "),
		run: c.name === query,
	}))
}

/** Recién insertado el comando: qué se puede escribir a continuación. */
export function slashArgumentHint(text: string, list: SlashCommand[]): string {
	const name = /(?:^|\s)\/\/([\w.-]+) $/.exec(text)?.[1]
	const command = list.find((c) => c.name === name)
	return command ? `${command.argumentHint ?? "texto opcional"} · Enter para enviar` : ""
}

/** "//nombre" → "/nombre", la forma que expande el motor. Solo los que existen: "//" también es un comentario. */
export const toEngineText = (text: string, list: SlashCommand[]): string =>
	text.replace(/(^|\s)\/\/([\w.-]+)(?=\s|$)/g, (match, before: string, name: string) =>
		list.some((c) => c.name === name) ? `${before}/${name}` : match,
	)

export interface ParsedCommand {
	/** undefined: no existe. */
	name?: CommandName
	arg: string
}

/** undefined si es un mensaje normal; una ruta como "/tmp/a.txt" lo es. */
export function parseCommand(text: string): ParsedCommand | undefined {
	const m = /^\/([a-z-]+)(?:\s+([\s\S]*))?$/i.exec(text)
	if (!m) return undefined
	const command = COMMANDS.find((c) => names(c).includes(m[1].toLowerCase()))
	const arg = m[2]?.trim() ?? ""
	// "/tmp revisa esta carpeta" o "/help me with…" son mensajes, no comandos.
	if (arg && !command?.arg) return undefined
	return { name: command?.name, arg }
}

/** C35.05: lleva comandos de barra o menciones (@), que el motor debe expandir. */
export const needsExpansion = (text: string): boolean => /(?:^|\s)(?:\/[\w.-]+(?=\s|$)|@\S)/.test(text)

export const HELP = [
	"Comandos (escribe / para elegirlos en un menú):",
	...COMMANDS.map((c) => `   ${usage(c).padEnd(14)}${c.description}`),
	`   ${"//".padEnd(14)}${SLASH_HINT}`,
	"Teclado:",
	"   Shift+Enter       nueva línea (o Alt+Enter, Ctrl+J, \\ + Enter)",
	"   Ctrl+Retroceso    borrar la palabra anterior (Ctrl+Supr, la siguiente)",
	"   Ctrl+← / Ctrl+→   moverse por palabras",
	"   Inicio / Fin      inicio / fin de línea",
	"   Ctrl+U / Ctrl+K   borrar hasta el inicio / el final de la línea",
	"   ↑ / ↓             moverse entre líneas e historial",
	"   Mientras el agente trabaja, lo que envíes queda en cola; ↑ lo recupera para editarlo",
	"   Ctrl+C            interrumpir; de nuevo: salir",
	"Indicador de estado:",
	"   verde: listo · ámbar: trabajando · violeta: espera tu respuesta",
	"   gris: interrumpido · rojo: error",
].join("\n")
