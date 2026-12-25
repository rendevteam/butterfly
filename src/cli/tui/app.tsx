/**
 * App — orquestador de la TUI (C14)
 *
 * Conecta el motor (Task) con la interfaz:
 *   - estado del transcript (filas) desde el evento `Message`
 *   - multi-turno: primer turno → task.start(); siguientes → task.submitUserMessage()
 *   - interrumpir: Ctrl+C mientras trabaja detiene la tarea (session.ts); el mensaje
 *     siguiente la reanuda con la misma conversación. Ctrl+C de nuevo → salir
 *   - barra de estado con el contexto usado (TaskTokenUsageUpdated)
 */

import React, { useMemo, useState, useEffect, useRef, useCallback } from "react"
import { Box, Text, Static, useApp, useInput, useStdout } from "ink"
import { RooCodeEventName } from "@ren-code/types"
import { WelcomeScreen, welcomeLines } from "./welcome"
import { TranscriptRow } from "./transcript-row"
import { getCommands } from "../../services/command/commands"
import { HELP, needsExpansion, parseCommand, toEngineText, usableSlashCommands } from "./commands"
import { MENU_CHROME } from "./command-menu"
import { Input } from "./input"
import { Queued, queuedLines } from "./queued"
import { showStatusBar } from "./live-window"
import { contextPercent, contextWindowOf } from "./context-window"
import { StatusBar, type Status } from "./status-bar"
import { historyRows, toRow, parseFollowup, currentRowContext, type Row } from "./rows"
import { PALETTE, dim, paint } from "./theme"
import { buildCliApiConfiguration, type CliTaskHost } from "../cli-task-host"
import { getConfig, setModel } from "../config"
import { canResume, stopTask } from "../session"
import { delegationBlock, taskTitle, timeAgo } from "../history"
import { HistoryScreen } from "./history-screen"
import { SettingsScreen } from "./settings-screen"
import { cleanText } from "./text"
import { describeApi, listConfiguredModels } from "../providers"
import { currentIdentity } from "./identity"
import { ResetScreen } from "./reset-screen"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Task = any

interface Session {
	task: Task
	/** Todo lo que pidió el usuario: por si se interrumpe antes de guardar nada. */
	prompt: string
	/** Mensaje que se entrega cuando la tarea reanudada lo pide. */
	pending?: string
	/** Reanudando: resuelve cuando la tarea ya leyó su historial. */
	ready?: Promise<void>
	markReady?: () => void
	/** La conversación ya está guardada en disco. */
	hasHistory?: boolean
	/** C35.05: salieron de la cola del motor y aún no constan en la conversación. */
	delivering?: string[]
	/** Detenida (o deteniéndose): el próximo mensaje la reanuda en otra instancia. */
	stopped?: Promise<void>
}

const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join("\n\n")

/** Solo lo visible: el historial de la terminal es del usuario. ink redibuja desde arriba. */
/** Lo que cambia el aspecto de la conversación ya impresa. */
const lookOf = () => JSON.stringify([currentIdentity(), getConfig().showReasoning])
const clearScreen = () => process.stdout.write("\x1b[2J\x1b[H")

interface Props {
	host: CliTaskHost
	createTask: (prompt?: string, historyItem?: unknown) => Task
	/** Primer turno enviado por argv (si lo hay). Se dispara al montar. */
	initialPrompt?: string
	/** C33.10: tarea del historial a abrir al montar ("" = mostrar la lista). */
	resumeId?: string
	/** C35.07: cambia cuando hay que imprimir de nuevo toda la conversación. */
	printing?: number
	/** C33.03: reset completo hecho → la raíz abre el wizard. */
	onResetDone?: () => void
}

export const App: React.FC<Props> = ({ host, createTask, initialPrompt, resumeId, printing = 0, onResetDone }) => {
	const { exit } = useApp()
	const { stdout } = useStdout()
	// C33.01 (2026-12-23): identidad y proveedor desde config.ts (lo que dejó el wizard).
	const identity = currentIdentity()
	const agentName = identity.name
	const showReasoning = getConfig().showReasoning
	const { provider, model, endpoint: baseUrl } = describeApi(getConfig().apiConfiguration)

	const [rows, setRows] = useState<Row[]>([])
	const [status, setStatus] = useState<Status>("idle")
	// C33.08: respuestas sugeridas de la pregunta pendiente del agente.
	const [suggestions, setSuggestions] = useState<string[]>([])
	const [contextTokens, setContextTokens] = useState(0)
	// C33.04: la pantalla de reset se abre DENTRO del chat (Cancelar vuelve a la misma conversación).
	const [resetOpen, setResetOpen] = useState(false)

	// C33.10: historial de tareas (dentro del chat, como el reset).
	const [historyOpen, setHistoryOpen] = useState(false)
	// C35.09: ajustes. Guarda el aspecto al abrir, para saber si hay que reimprimir al cerrar.
	const [settingsOpen, setSettingsOpen] = useState<string>()
	// Cambia al reemplazar la conversación: <Static> cuenta lo ya impreso y omitiría filas.
	const [epoch, setEpoch] = useState(0)

	// C35.01: menú de comandos abierto en el campo de texto.
	const [menuOpen, setMenuOpen] = useState(false)
	// C35.04: los mismos que VS Code, con el descubrimiento del motor.
	const listSlashCommands = useCallback(async () => usableSlashCommands(await getCommands(host.cwd)), [host])
	const listModels = useCallback(() => listConfiguredModels(getConfig().apiConfiguration), [])

	const sessionRef = useRef<Session | null>(null)
	const inputLockRef = useRef(false) // true mientras el agente trabaja
	const lastCtrlCRef = useRef(0)
	// C35.05: mensajes escritos mientras el agente trabaja (la cola es la del motor).
	const [queue, setQueue] = useState<string[]>([])
	const [restored, setRestored] = useState<string>()
	const clearRestored = useCallback(() => setRestored(undefined), [])
	const [inputExtra, setInputExtra] = useState(0)
	/** Los envíos se procesan de uno en uno, en el orden en que se escribieron. */
	const sendingRef = useRef(Promise.resolve())
	const settledCountRef = useRef(0)
	const rowCtxRef = useRef(currentRowContext())

	// ── Aplica el estado de una fila al transcript (streaming-aware) ───────────
	const addNote = useCallback((icon: string, title: string, color: string = PALETTE.slate) => {
		const note = { key: Date.now() + 0.25, kind: "system", icon, title, color } as Row
		setRows((p) => {
			// C35.05: con el agente trabajando va ANTES de la fila viva: detrás, la daría por
			// terminada y quedaría impresa a medias.
			const live = inputLockRef.current && p.length > settledCountRef.current && p[p.length - 1].kind !== "user"
			return live ? [...p.slice(0, -1), note, p[p.length - 1]] : [...p, note]
		})
	}, [])

	const applyRow = useCallback((row: Row) => {
		setRows((prev) => {
			const idx = prev.findIndex((r) => r.key === row.key)
			if (idx === -1) {
				// C33.09: el motor envía la salida parcial y la final como mensajes distintos.
				const replaces = row.kind === "commandOutput" && prev[prev.length - 1]?.kind === "commandOutput"
				return [...(replaces ? prev.slice(0, -1) : prev), row]
			}
			const next = [...prev]
			next[idx] = row
			return next
		})
	}, [])

	// ── Suscripción a eventos del motor ────────────────────────────────────────
	const pendingAskRef = useRef<number | null>(null)
	const setRunning = useCallback(() => {
		if (pendingAskRef.current !== null) answeredRef.current.add(pendingAskRef.current)
		pendingAskRef.current = null
		setSuggestions([])
		inputLockRef.current = true
		setStatus("running")
	}, [])
	const addUserRow = useCallback((text: string) => {
		setRows((p) => [
			...p,
			{ key: Date.now() + 0.5, kind: "user", icon: "›", title: cleanText(text), color: PALETTE.user },
		])
	}, [])
	/** C35.05: vacía la cola y devuelve lo que no llegó al agente. */
	const takeQueue = useCallback((s: Session): string => {
		const service = s.task.messageQueueService
		const left = [...(s.delivering ?? []), ...service.messages.map((m: { text: string }) => m.text)]
		for (const m of [...service.messages]) service.removeMessage(m.id)
		s.delivering = []
		setQueue([])
		return join(...left)
	}, [])
	const answeredRef = useRef(new Set<number>())
	const wireTask = useCallback(
		(s: Session) => {
			const task = s.task
			const waitForUser = () => {
				inputLockRef.current = false
				setStatus("waiting")
			}
			// C33.04: el primer say("text") de la tarea es el eco del prompt del
			// usuario (antes de la 1ª api_req_started); ya se muestra como fila "›".
			let sawApiRequest = false
			// C35.05: tras editar o condensar, el motor saca un mensaje de la cola sin que haya
			// una pregunta esperándolo, y la siguiente lo borra. Sin esto lo recibe la siguiente.
			task.processQueuedMessages = () => undefined
			const dequeue = task.messageQueueService.dequeueMessage.bind(task.messageQueueService)
			task.messageQueueService.dequeueMessage = () => {
				// Con una herramienta ya aprobada, el texto viaja como comentario y el motor no
				// expande sus comandos de barra: espera a la siguiente pregunta o al fin del turno.
				const next = task.messageQueueService.messages[0]?.text
				const isTool = ["tool", "command", "use_mcp_server"].includes(task.clineMessages.at(-1)?.ask)
				if (next && isTool && task.askResponse !== undefined && needsExpansion(next)) return undefined
				const message = dequeue()
				if (message) s.delivering = [...(s.delivering ?? []), message.text]
				return message
			}
			task.messageQueueService.on("stateChanged", (messages: Array<{ text: string }>) => {
				if (sessionRef.current === s) setQueue(messages.map((m) => m.text))
			})
			/** El agente ya los recibió: pasan de la cola a la conversación. */
			const showDelivered = () => {
				if (!s.delivering?.length || s.stopped) return
				s.delivering.forEach(addUserRow)
				s.delivering = []
				setRunning()
			}
			task.on(RooCodeEventName.Message, ({ message }: { action: string; message: unknown }) => {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const m = message as any
				if (m?.say === "user_feedback" || m?.say === "api_req_started") showDelivered()
				if (m?.say === "api_req_started") sawApiRequest = true
				if (!sawApiRequest && m?.type === "say" && m?.say === "text") return
				// C33.09: la tarea reanudada ya leyó su historial y pide cómo seguir.
				if (m?.type === "ask" && (m.ask === "resume_task" || m.ask === "resume_completed_task")) {
					s.markReady?.()
					if (!s.stopped && s.pending) {
						const text = s.pending
						s.pending = undefined
						task.submitUserMessage(text)
					}
					return
				}
				// El motor no acepta texto aquí: el próximo mensaje reanuda la conversación.
				if (m?.type === "ask" && m.ask === "api_req_failed" && !m.partial) {
					const left = takeQueue(s)
					if (left) setRestored(left)
					s.stopped = stopTask(task)
					waitForUser()
					setStatus("error")
				}
				// Al reanudar, el motor repite el aviso inicial de contexto.
				if (s.hasHistory && m?.say === "context_status" && m.text?.includes('"init"')) return
				const row = toRow(m, rowCtxRef.current)
				if (row) applyRow(row)
				// C35.05: turno terminado. El motor avisa 2 s después; no hace falta esperarlo.
				if (m?.type === "ask" && m.ask === "completion_result" && !m.partial && task.messageQueueService.isEmpty()) {
					inputLockRef.current = false
					setStatus("idle")
				}
				// C33.08 (2026-12-23): pregunta completa → el motor queda bloqueado hasta
				// recibir la respuesta. Se libera el input y se ofrecen las sugerencias.
				if (m?.type === "ask" && m.ask === "followup" && !m.partial && !m.isAnswered && !answeredRef.current.has(m.ts)) {
					pendingAskRef.current = m.ts
					// En este orden: ink dibuja cada cambio por separado, y las sugerencias junto
					// a la fila aún viva podrían llenar un panel bajo (ver live-window.ts).
					waitForUser()
					setSuggestions(parseFollowup(m.text).suggestions)
				}
			})
			// Cualquier otra pregunta que requiera al usuario (el motor avisa a los 2 s).
			task.on(RooCodeEventName.TaskInteractive, waitForUser)
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			task.on(RooCodeEventName.TaskTokenUsageUpdated, (_taskId: string, usage: any) => {
				setContextTokens(usage.contextTokens ?? 0)
			})
			// Respondida justo cuando el motor avisaba de la pausa: sigue trabajando.
			task.on(RooCodeEventName.TaskActive, () => !s.stopped && setRunning())
			task.on(RooCodeEventName.TaskIdle, () => {
				// Fin de turno: el Task sigue vivo → listo para el siguiente followup.
				inputLockRef.current = false
				setStatus("idle")
			})
			task.on(RooCodeEventName.TaskCompleted, () => {
				inputLockRef.current = false
				setStatus("idle")
			})
			task.on(RooCodeEventName.TaskAborted, () => {
				s.stopped ??= Promise.resolve()
				inputLockRef.current = false
				setStatus("idle")
			})
		},
		[addUserRow, applyRow, setRunning, takeQueue],
	)

	// ── Detener y reanudar (C33.09) ────────────────────────────────────────────
	const stopSession = useCallback((s: Session): Promise<void> => {
		if (s.stopped) return s.stopped
		// Detener una tarea que aún lee su historial lo sobrescribiría vacío.
		const ready = s.ready ? Promise.race([s.ready, new Promise<void>((r) => setTimeout(r, 3000))]) : undefined
		if (inputLockRef.current) {
			s.stopped = ready ? ready.then(() => stopTask(s.task)) : stopTask(s.task)
			return s.stopped
		}
		s.stopped = (async () => {
			await ready
			// Al detenerla se guardan los mensajes en memoria: si avanzó en VS Code, los de disco.
			const id = s.task.taskId
			if (await host.history.changedElsewhere(id)) s.task.clineMessages = await host.history.messagesOf(id)
			await stopTask(s.task)
		})()
		return s.stopped
	}, [host])

	const startSession = useCallback(
		(text: string) => {
			const s: Session = { task: createTask(text), prompt: text }
			sessionRef.current = s
			host.activeTaskId = s.task.taskId
			wireTask(s)
			s.task.start()
		},
		[createTask, host, wireTask],
	)

	const resumeSession = useCallback(
		async (prev: Session, text: string) => {
			const next: Session = {
				task: prev.task,
				prompt: join(prev.prompt, text),
				pending: join(prev.pending, text),
				hasHistory: prev.hasHistory,
			}
			sessionRef.current = next
			await prev.stopped
			// Interrumpida o descartada mientras se detenía la anterior: `next` conserva lo pendiente.
			if (sessionRef.current !== next || next.stopped) return
			const historyItem = host.taskHistoryStore.get(prev.task.taskId)
			if (historyItem && (prev.hasHistory || canResume(prev.task, historyItem))) {
				next.hasHistory = true
				next.ready = new Promise((r) => (next.markReady = r))
				next.task = createTask(undefined, historyItem)
				wireTask(next)
			} else {
				startSession(next.prompt)
			}
		},
		[createTask, host, startSession, wireTask],
	)

	const interrupt = useCallback(() => {
		const s = sessionRef.current
		if (!s) return
		// C35.05: lo que quedó en cola vuelve al campo de texto.
		const left = takeQueue(s)
		if (left) setRestored(left)
		// `resumeSession` en curso: aún no hay tarea nueva que detener.
		if (s.pending && !s.ready) s.stopped = Promise.resolve()
		else void stopSession(s)
		inputLockRef.current = false
		setStatus("paused")
		setRows((p) => [
			...p
				.filter((r) => !r.streaming || r.title.trim())
				.map((r) => {
					if (!r.streaming) return r
					return {
						...r,
						streaming: false,
						status: "cancelled" as const,
						// Un cierre a medias no es una tarea completada, ni sigue la cuenta atrás.
						kind: r.kind === "completion" ? ("assistant" as const) : r.kind,
						color: r.kind === "completion" ? PALETTE.user : r.color,
						body: r.kind === "error" ? undefined : r.body,
					}
				}),
			{
				key: Date.now(),
				kind: "system",
				icon: "⏸",
				title: "interrumpido — escribe para continuar, Ctrl+C otra vez para salir",
				color: PALETTE.amber,
			},
		])
	}, [stopSession, takeQueue])

	// ── Historial (C33.10) ─────────────────────────────────────────────────────
	const closeTask = useCallback(() => {
		if (sessionRef.current) void stopSession(sessionRef.current)
		sessionRef.current = null
		host.activeTaskId = undefined
		pendingAskRef.current = null
		inputLockRef.current = false
		setSuggestions([])
		setRows([])
		setEpoch((e) => e + 1)
		setContextTokens(0)
		setStatus("idle")
	}, [host, stopSession])

	/** C35.02: cierra la tarea (queda guardada) y muestra la bienvenida. */
	const goHome = useCallback(() => {
		clearScreen()
		setHistoryOpen(false)
		closeTask()
	}, [closeTask])

	const openHistory = useCallback(async () => {
		await host.history.load()
		setHistoryOpen(true)
	}, [host])

	/** Muestra una tarea guardada. El motor la reanuda al enviar el siguiente mensaje. */
	const openTask = useCallback(
		async (id: string, reload = false) => {
			setHistoryOpen(false)
			if (id === host.activeTaskId && !reload) return
			// Primero se guarda la actual; después se lee la elegida.
			if (sessionRef.current) await stopSession(sessionRef.current)
			const opened = await host.history.open(id)
			if (!opened) return addNote("⚠️", "La tarea ya no está en el historial.", PALETTE.coral)
			const { item, messages, resumable, usage } = opened
			if (delegationBlock(item, host.history.get)) {
				return addNote("⚠️", "Esta tarea depende de una subtarea en curso: continúala en VS Code.", PALETTE.amber)
			}
			closeTask()
			const moved = !item.workspace || host.setWorkspace(item.workspace)
			host.activeTaskId = id
			sessionRef.current = {
				task: { taskId: id },
				prompt: item.task,
				hasHistory: resumable,
				stopped: Promise.resolve(),
			}
			const info = [reload && "Esta tarea avanzó en VS Code o en otra terminal: se muestra al día.", `${taskTitle(item).slice(0, 80)} · ${timeAgo(item.ts)}`, `carpeta: ${host.cwd}`]
			if (!moved) info.push(`La carpeta original ya no existe: ${item.workspace}`)
			if (!resumable) info.push("No se guardó la conversación con el modelo: al escribir se empezará de nuevo.")
			setRows([
				...historyRows(messages, rowCtxRef.current),
				{ key: Date.now(), kind: "system", icon: "🕘", title: "Tarea del historial — escribe para continuar", body: info.filter(Boolean).join("\n"), color: PALETTE.slate },
			])
			setContextTokens(usage.contextTokens)
			// Si quedó una pregunta sin responder, se ofrecen sus sugerencias.
			const lastMessage = messages.filter((m) => !m.ask?.startsWith("resume_")).at(-1)
			if (lastMessage?.ask === "followup" && !lastMessage.partial && !lastMessage.isAnswered) {
				setStatus("waiting")
				setSuggestions(parseFollowup(lastMessage.text).suggestions)
			}
		},
		[addNote, closeTask, host, stopSession],
	)

	// ── Envío de un turno ──────────────────────────────────────────────────────
	const send = useCallback(
		(text: string) => {
			const command = parseCommand(text)
			// C35.05: estos cambian de tarea o de pantalla.
			const leaves = command?.name && !["help", "model", "clear"].includes(command.name)
			if (leaves && inputLockRef.current)
				return addNote("·", `${currentIdentity().name} está trabajando: Ctrl+C para interrumpir y luego ${text}`)
			switch (command?.name) {
				case "help":
					return addNote("❔", HELP)
				case "model": {
					const id = command.arg
					if (!id) return addNote("◧", `modelo actual: ${describeApi(getConfig().apiConfiguration).model} — usa: /model <id>`)
					if (/\s/.test(id)) return addNote("◧", "el id del modelo no puede tener espacios")
					setModel(id)
					const api = buildCliApiConfiguration()
					host.setApiConfiguration(api)
					sessionRef.current?.task.updateApiConfiguration?.(api)
					return addNote("◧", `modelo: ${id}`)
				}
				case "clear":
					clearScreen()
					setRows([])
					setEpoch((e) => e + 1)
					// Sin aviso se confundiría con /home: la conversación sigue abierta.
					return sessionRef.current ? addNote("·", "pantalla limpia: la conversación continúa") : undefined
				case "reset-all":
					return setResetOpen(true)
				case "home":
					return goHome()
				case "history":
					return void openHistory()
				case "continue":
					return void host.history.load().then(() => {
						const last = host.history.latest(host.cwd)
						return last ? openTask(last.id) : addNote("·", "no hay tareas anteriores en esta carpeta")
					})
				case "settings":
					return setSettingsOpen(lookOf())
				case "exit":
					return void cleanupAndExit()
			}
			const deliver = (text: string) => {
				addUserRow(text)

				// multi-turno: reutiliza el Task o crea uno nuevo
				const s = sessionRef.current
				if (!s) startSession(text)
				else if (s.stopped) void resumeSession(s, text)
				else s.task.submitUserMessage(text)
				setRunning()
			}
			const dispatch = async (text: string) => {
				const s = sessionRef.current
				if (s && inputLockRef.current) {
					// C35.05: ocupado → a la cola del motor, como en VS Code. Si la tarea aún se está
					// reanudando, se une al mensaje que la reanuda.
					if (!s.pending) return void s.task.messageQueueService.addMessage(text)
					s.pending = join(s.pending, text)
					s.prompt = join(s.prompt, text)
					return addUserRow(text)
				}
				const id = s?.task.taskId
				// C33.11: si la tarea avanzó en VS Code, se recarga antes de continuarla.
				if (id && (await host.history.changedElsewhere(id))) await openTask(id, true)
				deliver(text)
			}
			const enqueue = (work: () => Promise<void>) => {
				sendingRef.current = sendingRef.current.then(work).catch((e) => {
					addNote("⚠", `no se pudo enviar: ${e instanceof Error ? e.message : String(e)}`)
					setRestored(text)
				})
			}
			// C35.04: comandos de barra. También valen con una sola barra, como en VS Code.
			const alone = /^\/\/?([\w.-]+)$/.exec(text)?.[1]
			if (!alone && !/(^|\s)\/\//.test(text)) return enqueue(() => dispatch(text))
			enqueue(async () => {
				const list = await listSlashCommands()
				if (alone && !list.some((c) => c.name === alone))
					return addNote("·", `comando desconocido: ${text} — escribe / o // para ver los disponibles`)
				await dispatch(toEngineText(text, list))
			})
		},
		[addNote, addUserRow, goHome, host, listSlashCommands, openHistory, openTask, startSession, resumeSession, setRunning],
	)

	// ── Primer turno por argv: se envía una vez al montar ─────────────────────
	const sentInitialRef = useRef(false)
	useEffect(() => {
		// Al cerrar la terminal: guardar y detener lo que esté en curso.
		host.onShutdown = async () => {
			if (sessionRef.current) await stopSession(sessionRef.current)
		}
		if (sentInitialRef.current) return
		sentInitialRef.current = true
		if (resumeId === "") return void openHistory()
		if (resumeId) return void openTask(resumeId).then(() => initialPrompt && send(initialPrompt))
		if (initialPrompt) send(initialPrompt)
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	// ── Ctrl+C: interrumpir → salir ────────────────────────────────────────────
	useInput((input, key) => {
		if (!key.ctrl || input !== "c") return
		const now = Date.now()
		const isRunning = inputLockRef.current

		if (now - lastCtrlCRef.current < 1500 && !isRunning) {
			// segunda Ctrl+C con el agente ocioso → salir
			void cleanupAndExit()
			return
		}
		lastCtrlCRef.current = now
		if (isRunning) interrupt()
		else addNote("·", "Ctrl+C de nuevo para salir")
	})

	async function cleanupAndExit() {
		// Espera a que se detenga: si no, un comando en curso seguiría vivo tras salir.
		if (sessionRef.current) await stopSession(sessionRef.current)
		exit()
	}

	// ── Render ─────────────────────────────────────────────────────────────────
	// Estabilización visual (flicker/saltos):
	//   - Filas asentadas → <Static>: ink las imprime UNA sola vez al scrollback
	//     y nunca las redibuja (cero parpadeo, se "congelan" al llegar arriba).
	//   - Frame vivo → solo la última fila (la que puede estar streaming) + el
	//     spinner "trabajando" + input + statusbar. Es la única zona que ink
	//     borra y reescribe en cada render (12×/s por el spinner). Al ser
	//     mínima, el borrado/reescritura es barato y no salta.
	const termRows = stdout?.rows ?? 24
	// C35.01: en terminales bajas la bienvenida deja su sitio al menú.
	const showWelcome = rows.length === 0 && !resetOpen && !historyOpen && !settingsOpen && !(menuOpen && termRows < 22)
	const lastTask = showWelcome ? host.history.latest(host.cwd) : undefined
	// C33.09: alto del input para que el bloque vivo quepa: margen, avisos ↑/↓, barra
	// (4) y salto final; más la bienvenida o las sugerencias si están.
	const welcomeHeight = showWelcome ? welcomeLines(termRows, !!lastTask, menuOpen) : 0
	// C35.01: con el menú abierto el campo tiene una sola línea, sin avisos ↑/↓.
	// C35.05: trabajando, además caben la fila viva (3), "trabajando" (2) y la cola.
	const queueLines = queuedLines(queue.length, termRows)
	const busyLines = queueLines + (status === "running" ? 5 : 0)
	const reserved = inputExtra + queueLines
	const menuSize = Math.max(1, Math.min(10, termRows - 8 - welcomeHeight - busyLines - MENU_CHROME))
	const inputLines = Math.max(
		1,
		Math.min(10, termRows - 9 - welcomeHeight - busyLines - (suggestions.length ? suggestions.length + 1 : 0)),
	)
	// C35.08: la del modelo de la tarea abierta; antes de abrir una, la de la configuración.
	const savedApi = getConfig().apiConfiguration
	const configuredWindow = useMemo(() => contextWindowOf(buildCliApiConfiguration()), [savedApi])
	const task = sessionRef.current?.task
	const contextWindow = task?.api ? contextWindowOf(task.apiConfiguration, task.api) : configuredWindow
	// C33.07 (2026-12-23): la última fila solo queda viva mientras puede cambiar. Al
	// terminar el turno se asienta completa: así el bloque vivo nunca alcanza la
	// altura de la terminal (ver live-window.ts). Lo ya impreso no vuelve atrás.
	const last = rows[rows.length - 1]
	const lastIsLive = !!last && last.kind !== "user" && (status === "running" || !!last.streaming)
	if (settledCountRef.current > rows.length) settledCountRef.current = 0 // /clear, /reset
	settledCountRef.current = Math.max(settledCountRef.current, rows.length - (lastIsLive ? 1 : 0))
	const settled = rows.slice(0, settledCountRef.current)
	const live = rows.length > settledCountRef.current ? last : null

	return (
		<Box flexDirection="column" width="100%">
			{showWelcome && (
				<WelcomeScreen
					rows={termRows}
					identity={identity}
					provider={provider}
					model={model}
					baseUrl={baseUrl}
					menuOpen={menuOpen}
					last={lastTask && { title: taskTitle(lastTask), ago: timeAgo(lastTask.ts) }}
				/>
			)}

			{/* Filas asentadas → scrollback (no se redibujan) */}
			{/* C33.07: <Static> es absoluto y no hereda ancho; sin él, el texto colapsa. */}
			<Static<Row> key={`${epoch}-${printing}`} items={settled} style={{ width: "100%" }}>
				{(row) => <TranscriptRow key={row.key} row={row} isLast={false} hidden={!showReasoning && row.kind === "reasoning"} />}
			</Static>

			{/* Frame vivo: última fila (streaming) + "trabajando" */}
			{/* C33.04: sin marginTop: el espacio vive dentro de cada fila, así el hilo
			    conductor no se corta entre las filas asentadas y la viva. */}
			{live && <TranscriptRow row={live} isLast={true} reserved={reserved} hidden={!showReasoning && live.kind === "reasoning"} />}
			{status === "running" && <WorkingLine />}

			{historyOpen ? (
				<HistoryScreen
					accent={identity.accent}
					history={host.history}
					workspace={host.cwd}
					currentId={host.activeTaskId}
					onOpen={(id) => void openTask(id)}
					onClose={() => setHistoryOpen(false)}
					onHome={goHome}
				/>
			) : settingsOpen ? (
				<SettingsScreen
					onProvider={() => {
						const api = buildCliApiConfiguration()
						host.setApiConfiguration(api)
						sessionRef.current?.task.updateApiConfiguration?.(api)
					}}
					onClose={() => {
						if (lookOf() !== settingsOpen && rows.length > 0) {
							// Todo de nuevo, con el aspecto elegido (como al cambiar el ancho, C35.07).
							process.stdout.write("\x1b[2J\x1b[3J\x1b[H")
							setEpoch((e) => e + 1)
						}
						rowCtxRef.current = currentRowContext()
						setSettingsOpen(undefined)
					}}
				/>
			) : resetOpen ? (
				<ResetScreen
					accent={identity.accent}
					onCancel={() => setResetOpen(false)}
					onDone={() => {
						if (sessionRef.current) void stopSession(sessionRef.current)
						sessionRef.current = null
						host.activeTaskId = undefined
						onResetDone?.()
					}}
				/>
			) : (
				<>
				{queue.length > 0 && <Queued messages={queue} rows={termRows} />}
				<Input
					placeholder={
						suggestions.length > 0
							? "↑/↓ y Enter para elegir, o escribe tu respuesta"
							: status === "running"
								? `Escribe mientras ${agentName} trabaja: lo recibirá en cuanto pueda`
								: status === "waiting"
								? `Responde a ${agentName}…`
								: `Pregúntale a ${agentName}…  (/ comandos · // comandos de barra)`
					}
					suggestions={suggestions}
					onRecallQueued={() => {
						const service = sessionRef.current?.task.messageQueueService
						const message = service?.messages.at(-1)
						if (message) service.removeMessage(message.id)
						return message?.text
					}}
					restored={restored}
					onRestored={clearRestored}
					onExtraLines={setInputExtra}
					onSubmit={send}
					listModels={listModels}
					listSlashCommands={listSlashCommands}
					currentModel={model}
					menuSize={menuSize}
					onMenuChange={setMenuOpen}
					maxLines={inputLines}
					accent={identity.accent}
				/>

				{(status !== "running" || showStatusBar(termRows - reserved)) && (
					<Box marginTop={1} width="100%">
						<StatusBar
							status={status}
							provider={provider}
							model={model}
							contextWindow={contextWindow.total}
							contextPercent={contextPercent(contextTokens, contextWindow)}
						/>
					</Box>
				)}
				</>
			)}
		</Box>
	)
}

/** "Pensando... (12 s)": spinner y segundos desde que empezó el turno (C35.10). */
const WorkingLine: React.FC = () => {
	const [t, setT] = React.useState(0)
	const [start] = React.useState(Date.now)
	useEffect(() => {
		const id = setInterval(() => setT((x) => x + 1), 80)
		return () => clearInterval(id)
	}, [])
	const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
	return (
		<Box flexDirection="row" gap={1} marginTop={1}>
			<Text>{paint(currentIdentity().accent, frames[t % frames.length])}</Text>
			<Text>{dim(`Pensando... (${Math.floor((Date.now() - start) / 1000)} s)`)}</Text>
		</Box>
	)
}
