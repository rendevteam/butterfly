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
import process from "node:process"

import React from "react"
import { render } from "ink"

import { Task } from "../core/task/Task"
import { RooCodeEventName } from "@ren-code/types"
import { CliTaskHost, buildCliApiConfiguration, getStoragePath } from "./cli-task-host"
import { getConfig } from "./config"
import { App } from "./tui/app"
import { toRow } from "./tui/rows"
import { PALETTE } from "./tui/theme"

// ──────────────────────────────────────────────────────────────────────────────
// Argumentos
// ──────────────────────────────────────────────────────────────────────────────

interface CliArgs {
	prompt: string | undefined
	interactive: boolean
	model?: string
	verbose: boolean
}

function parseArgs(argv: string[]): CliArgs {
	const args: CliArgs = { prompt: undefined, interactive: false, verbose: false }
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
			"Butterfly CLI — asistente de IA agéntico en terminal",
			"",
			"Uso:",
			"  rencode                          Modo interactivo (TUI)",
			'  rencode "tu instrucción"         Ejecuta una tarea',
			"  rencode -v 'instrucción'         Salida detallada (pipeline)",
			"",
			"Opciones:",
			"  --model <id>                     Modelo a usar (o RENCLI_MODEL)",
			"  -v, --verbose                    Ver actividad de tools",
			"  -h, --help                       Esta ayuda",
			"",
			"Dentro de la TUI:",
			"  Enter / Shift+Enter              enviar / nueva línea",
			"  ↑ ↓                              historial",
			"  Ctrl+C                           interrumpir · de nuevo: salir",
			"  /help /model /clear /reset /exit comandos",
			"",
			"Config (env):",
			"  RENCLI_PROVIDER   ollama|openai|openai-compatible|openrouter|lmstudio (default: ollama)",
			"  RENCLI_MODEL      id del modelo (default: qwen2.5-coder:7b para ollama)",
			"  RENCLI_BASE_URL   base URL del endpoint",
			"  OPENAI_API_KEY / RENCLI_API_KEY  API key (endpoints OpenAI-compatible)",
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
function createTask(host: CliTaskHost, prompt: string): any {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const apiConfiguration = (host as any).apiConfiguration
	return new Task({
		provider: host,
		apiConfiguration,
		task: prompt,
		enableCheckpoints: false,
		startTask: false,
		workspacePath: process.cwd(),
	} as never)
}

// ──────────────────────────────────────────────────────────────────────────────
// TUI (TTY)
// ──────────────────────────────────────────────────────────────────────────────

interface EnvInfo {
	provider: string
	model: string
	baseUrl: string
	agentName: string
	agentEmoji: string
}

function getEnvInfo(host: CliTaskHost): EnvInfo {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const cfg = (host as any).apiConfiguration as Record<string, any>
	const provider = cfg?.apiProvider ?? "ollama"
	const model =
		cfg?.openAiModelId ??
		cfg?.ollamaModelId ??
		cfg?.openRouterModelId ??
		cfg?.lmStudioModelId ??
		process.env.RENCLI_MODEL ??
		"-"
	const baseUrl =
		cfg?.openAiBaseUrl ??
		cfg?.ollamaBaseUrl ??
		cfg?.openRouterBaseUrl ??
		cfg?.lmStudioBaseUrl ??
		process.env.RENCLI_BASE_URL ??
		"-"
	const state = host.getState()
	return {
		provider,
		model: String(model),
		baseUrl: String(baseUrl),
		agentName: String((state as any)?.agentName ?? getConfig().agent.name),
		agentEmoji: String((state as any)?.agentEmoji ?? getConfig().agent.icon),
	}
}

async function runTui(host: CliTaskHost, firstPrompt: string | undefined): Promise<void> {
	const env = getEnvInfo(host)
	const app = React.createElement(App, {
		host,
		agentName: env.agentName,
		agentEmoji: env.agentEmoji,
		provider: env.provider,
		model: env.model,
		baseUrl: env.baseUrl,
		// Si llegó un prompt por argv, se dispara como primer turno al montar.
		initialPrompt: firstPrompt,
		createTask: (prompt: string) => createTask(host, prompt),
	})
	const { waitUntilExit } = render(app as React.ReactElement, {
		// Ctrl+C lo gestiona la app (pausar → salir). Con el default (true),
		// ink instala su propio handler SIGINT y mata el proceso antes de que
		// el useInput de la app lo procese.
		exitOnCtrlC: false,
	})
	await waitUntilExit()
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
	ctx: any = { agentName: getConfig().agent.name, agentEmoji: getConfig().agent.icon }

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
				const agentName = getConfig().agent.name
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
async function runPipelineTurn(host: CliTaskHost, prompt: string, verbose: boolean): Promise<number> {
	const task = createTask(host, prompt)
	const renderer = new FlatRenderer(verbose)
	const state = await host.getState()
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	renderer.ctx = { agentName: (state as any)?.agentName ?? getConfig().agent.name, agentEmoji: (state as any)?.agentEmoji ?? getConfig().agent.icon }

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
			task.start()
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

	// Si no hay prompt ni flag interactivo y stdin NO es TTY → leer de pipe.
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

	const host = new CliTaskHost({ workspacePath: process.cwd(), logPrefix: "" })
	if (args.model) {
		process.env.RENCLI_MODEL = args.model
		host.setApiConfiguration(buildCliApiConfiguration())
	}

	const isTty = process.stdout.isTTY

	if (args.prompt && !isTty) {
		// one-shot en pipeline
		const code = await runPipelineTurn(host, args.prompt, args.verbose)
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
	await runTui(host, args.prompt)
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
