/**
 * RenCode CLI — RENCLI (C14)
 *
 * NOTE: el shebang `#!/usr/bin/env node` lo inyecta esbuild (banner). No
 * declararlo aquí para evitar duplicado en el bundle.
 *
 * Entry point del agente standalone en terminal. Reutiliza el mismo motor de
 * la extensión (Task + tools + prompts + providers locales) vía:
 *   - vscode-shim   → cubre las APIs de "vscode" que usa el motor.
 *   - CliTaskHost   → anfitrión que reemplaza a ClineProvider.
 *
 * TUI (C14):
 *   - TTY  → interfaz interactiva en `ink` (multi-turno + pausa + feedback vivo).
 *   - no-TTY → modo "pipeline" (one-shot / piped) con salida plana.
 *
 * Uso:
 *   rencode                      # interactivo (TUI)
 *   rencode "refactoriza auth.ts" # one-shot (TUI o pipeline según TTY)
 *   cat a.txt | rencode "resúmelo"
 *
 * Config vía env (o ~/.rencli/settings.json):
 *   RENCLI_PROVIDER  ollama | openai | openai-compatible | openrouter | lmstudio
 *   RENCLI_MODEL     id del modelo
 *   RENCLI_BASE_URL  base URL del endpoint
 */

import * as readline from "node:readline"
import * as nodeFs from "node:fs"
import * as nodePath from "node:path"
import * as nodeUtil from "node:util"
import process from "node:process"

import React from "react"
import { render } from "ink"

import { Task } from "../core/task/Task"
import { RooCodeEventName, type HistoryItem } from "@ren-code/types"
import { setAgentNameResolver } from "../i18n"
import { PRODUCT_NAME } from "./product"
import { COMMANDS, usage } from "./tui/commands"
import { CliTaskHost, buildCliApiConfiguration, getStoragePath } from "./cli-task-host"
import { delegationBlock } from "./history"
import { getConfig, isConfigured, reloadConfig } from "./config"
import { Root } from "./tui/root"
import { migrateGlobalConfigDirectory } from "../services/roo-config/migrateGlobalConfig"
import { installKeyboard } from "./tui/keyboard"
import { toRow, parseFollowup } from "./tui/rows"
import { currentIdentity } from "./tui/identity"
import { PALETTE } from "./tui/theme"

// ──────────────────────────────────────────────────────────────────────────────
// Argumentos
// ──────────────────────────────────────────────────────────────────────────────

interface CliArgs {
	prompt: string | undefined
	interactive: boolean
	model?: string
	verbose: boolean
	/** C33.03: `--reset` — comenzar desde 0. */
	reset: boolean
	/** C33.10: `--continue` / `--resume [id]` ("" = elegir de la lista). */
	continueLast?: boolean
	resumeId?: string
}

function parseArgs(argv: string[]): CliArgs {
	const args: CliArgs = { prompt: undefined, interactive: false, verbose: false, reset: false }
	const positional: string[] = []

	for (let i = 0; i < argv.length; i++) {
		const a = argv[i]
		switch (a) {
			case "-i":
			case "--interactive":
				args.interactive = true
				break
			case "-v":
			case "--verbose":
				args.verbose = true
				break
			case "--reset":
				args.reset = true
				break
			case "-c":
			case "--continue":
				args.continueLast = true
				break
			case "-r":
			case "--resume":
				// El id es opcional; un texto que no lo parece es la instrucción.
				args.resumeId = /^[0-9a-f-]{36}$/i.test(argv[i + 1] ?? "") ? argv[++i] : ""
				break
			case "--model":
				args.model = argv[++i]
				break
			case "-h":
			case "--help":
				printHelp()
				process.exit(0)
				break
			default:
				positional.push(a)
		}
	}

	args.prompt = positional.join(" ") || undefined
	return args
}

function printHelp(): void {
	process.stderr.write(
		[
			`${PRODUCT_NAME} — asistente de IA agéntico en terminal`,
			"",
			"Uso:",
			"  rencode                          Modo interactivo (TUI)",
			'  rencode "tu instrucción"         Ejecuta una tarea',
			"  rencode -v 'instrucción'         Salida detallada (pipeline)",
			"",
			"Opciones:",
			"  --model <id>                     Modelo a usar (o RENCLI_MODEL)",
			"  -v, --verbose                    Ver actividad de tools",
			"  -c, --continue                   Continuar la última tarea de esta carpeta",
			"  -r, --resume [id]                Abrir el historial de tareas (o una tarea)",
			"  --reset                          Comenzar desde 0 (pregunta qué borrar)",
			"  -h, --help                       Esta ayuda",
			"",
			"Dentro de la TUI:",
			"  Enter / Shift+Enter              enviar / nueva línea",
			"  Alt+Enter, Ctrl+J o \\ + Enter    nueva línea si la terminal no distingue Shift+Enter",
			"  Ctrl+Retroceso / Ctrl+Supr       borrar la palabra anterior / siguiente",
			"  Ctrl+← / Ctrl+→                  moverse por palabras",
			"  Inicio / Fin · Ctrl+U / Ctrl+K   inicio y fin de línea · borrar hasta ellos",
			"  ↑ ↓                              moverse entre líneas e historial",
			"  Ctrl+C                           interrumpir · de nuevo: salir",
			"  /                                menú de comandos:",
			...COMMANDS.map((c) => `    ${usage(c).padEnd(31)}${c.description}`),
			"  //                               comandos de barra de Butterfly (los mismos de VS Code)",
			"",
			"Config (env):",
			"  RENCLI_PROVIDER   ollama|openai|openai-compatible|openrouter|lmstudio (default: ollama)",
			"  RENCLI_MODEL      id del modelo (default: qwen2.5-coder:7b para ollama)",
			"  RENCLI_BASE_URL   base URL del endpoint",
			"  OPENAI_API_KEY / RENCLI_API_KEY  API key (endpoints OpenAI-compatible)",
			"",
			"  RENCLI_KEYBOARD=basic            no usar el teclado extendido de la terminal",
			"",
			`Storage: ${getStoragePath()}`,
			"",
		].join("\n"),
	)
}

// ──────────────────────────────────────────────────────────────────────────────
// Fábrica de Task (multi-turno: un Task persistente por sesión)
// ──────────────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createTask(host: CliTaskHost, prompt?: string, historyItem?: any): any {
	host.useStorageFor(historyItem?.id)
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const apiConfiguration = (host as any).apiConfiguration
	return new Task({
		provider: host,
		apiConfiguration,
		// C33.09: con historyItem se reanuda la conversación (el motor solo lo hace al construir).
		...(historyItem ? { historyItem, taskNumber: historyItem.number, initialStatus: historyItem.status } : { task: prompt, taskNumber: 1 }),
		enableCheckpoints: false,
		startTask: !!historyItem,
		workspacePath: process.cwd(),
	} as never)
}

// ──────────────────────────────────────────────────────────────────────────────
// TUI (TTY)
// ──────────────────────────────────────────────────────────────────────────────

async function runTui(host: CliTaskHost, firstPrompt: string | undefined, startIn: "wizard" | "chat" | "reset", resumeId?: string): Promise<void> {
	// C33.02 (2026-12-23): Root decide la fase (wizard sin proveedor, chat, reset).
	const app = React.createElement(Root, {
		host,
		startIn,
		resumeId,
		// Si llegó un prompt por argv, se dispara como primer turno del chat.
		initialPrompt: firstPrompt,
		createTask: (prompt?: string, historyItem?: unknown) => createTask(host, prompt, historyItem),
	})
	// C33.04 (2026-12-23): los console.* del motor (p. ej. "[Task#dispose] …") se
	// colaban entre las filas de la TUI. Mientras la TUI está activa van a
	// ~/.rencli/cli.log; ink no parchea la consola.
	const logStream = nodeFs.createWriteStream(nodePath.join(getStoragePath(), "cli.log"), { flags: "a" })
	for (const level of ["log", "info", "debug", "warn", "error"] as const) {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		;(console as any)[level] = (...a: unknown[]) =>
			logStream.write(`[${new Date().toISOString()}] ${level}: ${nodeUtil.format(...a)}\n`)
	}
	const restoreKeyboard = installKeyboard(process.stdin, process.stdout, async () => {
		await host.onShutdown?.()
		await host.history.flush()
	})
	// Un error suelto del motor no puede cerrar la interfaz (en VS Code tampoco lo hace).
	process.on("unhandledRejection", (reason) => console.error("[unhandledRejection]", reason))
	const { waitUntilExit } = render(app as React.ReactElement, {
		patchConsole: false,
		// Ctrl+C lo gestiona la app (pausar → salir). Con el default (true),
		// ink instala su propio handler SIGINT y mata el proceso antes de que
		// el useInput de la app lo procese.
		exitOnCtrlC: false,
	})
	await waitUntilExit()
	restoreKeyboard()
	await host.history.flush()
	if (host.activeTaskId && host.history.get(host.activeTaskId)) {
		process.stdout.write("\nTarea guardada. Para retomarla, abre el CLI en esta carpeta con --continue (o --resume para ver el historial).\n")
	}
}

// ──────────────────────────────────────────────────────────────────────────────
// Pipeline (no-TTY): salida plana, reutiliza el mapeo de filas
// ──────────────────────────────────────────────────────────────────────────────

const useColor = () => process.stdout.isTTY && !process.env.NO_COLOR
const paint = (c: string, s: string) => (useColor() ? `\x1b[38;2;${hex2rgb(c)}m${s}\x1b[0m` : s)
function hex2rgb(hex: string) {
	const h = hex.replace("#", "")
	return `${parseInt(h.slice(0, 2), 16)};${parseInt(h.slice(2, 4), 16)};${parseInt(h.slice(4, 6), 16)}`
}

/** Renderer plano para stdout (no-TTY). Prosa limpia por defecto; -v añade tools. */
class FlatRenderer {
	private lastTextTs = 0
	private lastTextLen = 0
	private sawApi = false
	private verbose: boolean
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	ctx: any = (() => { const id = currentIdentity(); return { agentName: id.name, agentEmoji: id.emoji, accent: id.accent } })()

	constructor(verbose: boolean) {
		this.verbose = verbose
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	render(_action: string, message: any): void {
		if (message?.say === "api_req_started" || message?.say === "api_req_finished") this.sawApi = true
		const row = toRow(message, this.ctx)
		if (!row) return

		// Prosa del modelo / resultado final → stdout (la salida canónica).
		if (row.kind === "assistant" || row.kind === "completion") {
			if (!this.sawApi && row.kind === "assistant") return // omite el eco del prompt
			const ts = message.ts
			if (ts !== this.lastTextTs) {
				const agentName = currentIdentity().name
				process.stdout.write(
					row.kind === "completion"
						? `\n${paint(PALETTE.mint, `✓ ${agentName}`)}\n`
						: `\n${paint(PALETTE.renavy, row.icon)} ${paint(PALETTE.user, agentName)} `,
				)
				this.lastTextTs = ts
				this.lastTextLen = 0
			}
			const full = row.title ?? ""
			if (full.length >= this.lastTextLen) {
				process.stdout.write(full.slice(this.lastTextLen))
				this.lastTextLen = full.length
			}
			if (!row.streaming) {
				process.stdout.write("\n")
				this.lastTextTs = 0
				this.lastTextLen = 0
			}
			return
		}

		// El resto (tools, comandos, razonamiento, …) → solo en verbose, a stderr.
		if (!this.verbose) return
		if (row.streaming) return
		const body = row.body ? `  ${paint("#475569", row.body.split("\n")[0].slice(0, 100))}` : ""
		process.stderr.write(`${paint(row.color, row.icon)} ${paint(row.color, row.title)}${body}\n`)
	}
}

/** Ejecuta un turno en modo pipeline y devuelve el código de salida. */
async function runPipelineTurn(host: CliTaskHost, prompt: string, verbose: boolean, item?: HistoryItem): Promise<number> {
	const task = createTask(host, prompt, item)
	const renderer = new FlatRenderer(verbose)

	return await new Promise<number>((resolve) => {
		let settled = false
		const settle = (code: number) => {
			if (!settled) {
				settled = true
				resolve(code)
			}
		}
		task.on(RooCodeEventName.Message, ({ action, message }: { action: string; message: unknown }) => {
			try {
				renderer.render(action, message)
			} catch (err) {
				process.stderr.write(`[renderer] ${(err as Error).message}\n`)
			}
		})
		// C33.08 (2026-12-23): sin terminal no hay quien responda; antes quedaba colgado.
		task.on(RooCodeEventName.Message, ({ message: m }: { message: any }) => {
			if (item && !m?.partial && (m?.ask === "resume_task" || m?.ask === "resume_completed_task")) {
				task.submitUserMessage(prompt)
				return
			}
			if (m?.type !== "ask" || m.ask !== "followup" || m.partial || m.isAnswered || settled) return
			const { question, suggestions } = parseFollowup(m.text)
			process.stdout.write(`\n❓ ${question}\n${suggestions.map((s) => `   - ${s}\n`).join("")}`)
			process.stderr.write("\nEl agente necesita una respuesta para continuar. Inclúyela en la instrucción o usa el modo interactivo.\n")
			settle(1)
		})
		task.on(RooCodeEventName.TaskCompleted, () => {
			process.stdout.write(paint(PALETTE.mint, "\n✓ Tarea completada\n"))
			settle(0)
		})
		task.on(RooCodeEventName.TaskIdle, () => {
			process.stdout.write(paint("#64748b", "\n— fin de turno —\n"))
			settle(0)
		})
		task.on(RooCodeEventName.TaskAborted, () => {
			process.stdout.write(paint(PALETTE.coral, "\n✗ Tarea abortada\n"))
			settle(1)
		})
		try {
			if (!item) task.start()
		} catch (err) {
			process.stderr.write(paint(PALETTE.coral, `\nError al iniciar: ${(err as Error).message}\n`))
			settle(1)
		}
	})
}

// ──────────────────────────────────────────────────────────────────────────────
// Main
// ──────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
	const args = parseArgs(process.argv.slice(2))
	setAgentNameResolver(() => getConfig().agent.name)
	// C39.01: antes de leer comandos, reglas, skills o resúmenes. Si falla, se sigue usando ~/.rencode.
	await migrateGlobalConfigDirectory()

	// Si no hay prompt ni flag interactivo y stdin NO es TTY → leer de pipe.
	if (args.continueLast || args.resumeId !== undefined) args.interactive ||= !!process.stdin.isTTY
	if (!args.prompt && !args.interactive) {
		if (process.stdin.isTTY) {
			args.interactive = true
		} else {
			// leer todo el stdin como prompt (one-shot)
			const data = await readStdin()
			args.prompt = data.trim() || undefined
		}
	}

	if (!args.prompt && !args.interactive) {
		printHelp()
		process.exit(1)
	}

	const isTty = process.stdout.isTTY

	// C33.02 (2026-12-23): sin proveedor, el wizard (solo en TTY). En pipeline no
	// se puede preguntar: se explica cómo configurarlo y se sale.
	if (!isTty && (args.reset || !isConfigured())) {
		process.stderr.write(
			paint(
				PALETTE.coral,
				args.reset
					? "\n--reset necesita una terminal interactiva.\n"
					: "\nButterfly CLI no tiene un proveedor configurado. Ejecuta `butterfly` en una terminal para abrir el asistente de configuración, o define RENCLI_PROVIDER, RENCLI_BASE_URL y RENCLI_MODEL.\n",
			),
		)
		process.exit(1)
	}

	const host = new CliTaskHost({ workspacePath: process.cwd(), logPrefix: "" })
	if (args.model) {
		process.env.RENCLI_MODEL = args.model
		reloadConfig() // los overrides RENCLI_* se leen al cargar la config
		host.setApiConfiguration(buildCliApiConfiguration())
	}

	// C33.10: historial compartido con la extensión.
	await host.history.load()
	let resumeId = args.resumeId
	if (args.continueLast) {
		resumeId = host.history.latest(host.cwd)?.id
		if (!resumeId) {
			process.stderr.write("No hay tareas anteriores en esta carpeta.\n")
			if (!isTty) process.exit(1)
		}
	} else if (resumeId && !host.history.get(resumeId)) {
		process.stderr.write(`No existe la tarea ${resumeId} en el historial.\n`)
		process.exit(1)
	}

	if (args.prompt && !isTty) {
		// one-shot en pipeline
		let item: HistoryItem | undefined
		if (resumeId !== undefined) {
			const opened = await host.history.open(resumeId)
			if (!opened?.resumable || delegationBlock(opened.item, host.history.get)) {
				process.stderr.write("Indica con --continue o --resume <id> una tarea que se pueda continuar.\n")
				process.exit(1)
			}
			item = opened.item
			if (item.workspace) host.setWorkspace(item.workspace)
		}
		const code = await runPipelineTurn(host, args.prompt, args.verbose, item)
		await host.history.flush()
		process.exit(code)
	}

	if (!args.prompt && !isTty) {
		// multi-línea por stdin (pipeline interactivo simple)
		const rl = readline.createInterface({ input: process.stdin, output: process.stderr })
		const q = (p: string) => new Promise<string>((res) => rl.question(p, res))
		for (;;) {
			const line = (await q("\n> ")).trim()
			if (!line) continue
			if (line === "exit" || line === "quit" || line === "q") break
			await runPipelineTurn(host, line, args.verbose)
		}
		rl.close()
		process.exit(0)
	}

	// TTY → TUI interactiva
	const startIn = args.reset ? "reset" : isConfigured() ? "chat" : "wizard"
	await runTui(host, args.prompt, startIn, resumeId)
	process.exit(0)
}

function readStdin(): Promise<string> {
	return new Promise((resolve) => {
		let data = ""
		process.stdin.setEncoding("utf8")
		process.stdin.on("data", (chunk) => (data += chunk))
		process.stdin.on("end", () => resolve(data))
	})
}

main().catch((err) => {
	process.stderr.write(paint(PALETTE.coral, `\nFatal: ${err?.stack ?? err?.message}\n`))
	process.exit(1)
})
