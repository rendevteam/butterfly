/**
 * App — orquestador de la TUI (C14)
 *
 * Conecta el motor (Task) con la interfaz:
 *   - estado del transcript (filas) desde el evento `Message`
 *   - multi-turno: primer turno → task.start(); siguientes → task.submitUserMessage()
 *   - pausa: Ctrl+C mientras trabaja → cancelCurrentRequest(); de nuevo → salir
 *   - barra de estado con tokens/costo (TaskTokenUsageUpdated)
 */

import React, { useState, useEffect, useRef, useCallback } from "react"
import { Box, Text, Static, useApp, useInput } from "ink"
import { RooCodeEventName } from "@ren-code/types"
import { WelcomeScreen } from "./welcome"
import { TranscriptRow } from "./transcript-row"
import { Input } from "./input"
import { StatusBar, type TokenStats } from "./status-bar"
import { toRow, type Row } from "./rows"
import { PALETTE, dim } from "./theme"
import type { CliTaskHost } from "../cli-task-host"
import { getConfig } from "../config"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Task = any

interface Session {
	task: Task
	started: boolean
	turnCount: number
}

interface Props {
	createTask: (prompt: string) => Task
	agentName: string
	agentEmoji: string
	provider: string
	model: string
	baseUrl: string
	/** Primer turno enviado por argv (si lo hay). Se dispara al montar. */
	initialPrompt?: string
}

export const App: React.FC<Props> = ({
	createTask,
	agentName,
	agentEmoji,
	provider,
	model,
	baseUrl,
	initialPrompt,
}) => {
	const { exit } = useApp()

	const [rows, setRows] = useState<Row[]>([])
	const [status, setStatus] = useState<"idle" | "running" | "paused" | "error">("idle")
	const [stats, setStats] = useState<TokenStats>({ tokensIn: 0, tokensOut: 0, contextTokens: 0, cost: 0 })
	const [paused, setPaused] = useState(false)

	const sessionRef = useRef<Session | null>(null)
	const inputLockRef = useRef(false) // true mientras el agente trabaja
	const lastCtrlCRef = useRef(0)
	const rowCtxRef = useRef({ agentName, agentEmoji })

	// ── Aplica el estado de una fila al transcript (streaming-aware) ───────────
	const applyRow = useCallback((row: Row) => {
		setRows((prev) => {
			const idx = prev.findIndex((r) => r.key === row.key)
			if (idx === -1) return [...prev, row]
			const next = [...prev]
			next[idx] = row
			return next
		})
	}, [])

	// ── Suscripción a eventos del motor ────────────────────────────────────────
	const wireTask = useCallback(
		(task: Task) => {
			task.on(RooCodeEventName.Message, ({ action, message }: { action: string; message: unknown }) => {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const row = toRow(message as any, rowCtxRef.current)
				if (row) applyRow(row)
			})
			task.on(RooCodeEventName.TaskTokenUsageUpdated, (_taskId: string, usage: TokenStats) => {
				setStats({
					tokensIn: usage.totalTokensIn ?? 0,
					tokensOut: usage.totalTokensOut ?? 0,
					contextTokens: usage.contextTokens ?? 0,
					cost: usage.totalCost ?? 0,
				})
			})
			task.on(RooCodeEventName.TaskIdle, () => {
				// Fin de turno: el Task sigue vivo → listo para el siguiente followup.
				inputLockRef.current = false
				setStatus("idle")
				setPaused(false)
			})
			task.on(RooCodeEventName.TaskCompleted, () => {
				inputLockRef.current = false
				setStatus("idle")
				setPaused(false)
			})
			task.on(RooCodeEventName.TaskAborted, () => {
				inputLockRef.current = false
				setStatus("idle")
				setPaused(false)
			})
		},
		[applyRow],
	)

	const setRunning = useCallback(() => {
		inputLockRef.current = true
		setStatus("running")
	}, [])

	// ── Envío de un turno ──────────────────────────────────────────────────────
	const send = useCallback(
		(text: string) => {
			// slash commands (los muestra la app como fila de sistema)
			if (text === "/help") {
				setRows((p) => [
					...p,
					{
						key: Date.now(),
						kind: "system",
						icon: "❔",
						title:
							"Comandos:\n   /model <id>  cambiar modelo\n   /clear    limpiar transcript\n   /reset    nueva conversación\n   /exit     salir",
						color: PALETTE.slate,
					},
				])
				return
			}
			if (text.startsWith("/model")) {
				const id = text.replace("/model", "").trim()
				setRows((p) => [
					...p,
					{ key: Date.now(), kind: "system", icon: "◧", title: id ? `modelo: ${id} (aplica en /reset)` : "usa: /model <id>", color: PALETTE.slate },
				])
				return
			}
			if (text === "/clear") {
				setRows([])
				return
			}
			if (text === "/reset") {
				sessionRef.current = null
				setRows([])
				setStats({ tokensIn: 0, tokensOut: 0, contextTokens: 0, cost: 0 })
				setStatus("idle")
				return
			}

			// fila del usuario
			setRows((p) => [
				...p,
				{ key: Date.now() + 0.5, kind: "user", icon: "›", title: text, color: PALETTE.user },
			])

			// multi-turno: reutiliza el Task o crea uno nuevo
			let s = sessionRef.current
			if (!s) {
				const task = createTask(text)
				s = { task, started: true, turnCount: 1 }
				sessionRef.current = s
				wireTask(task)
				task.start()
			} else {
				s.turnCount += 1
				s.task.submitUserMessage(text)
			}
			setRunning()
		},
		[createTask, wireTask, setRunning],
	)

	// ── Primer turno por argv: se envía una vez al montar ─────────────────────
	const sentInitialRef = useRef(false)
	useEffect(() => {
		if (initialPrompt && !sentInitialRef.current) {
			sentInitialRef.current = true
			send(initialPrompt)
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	// ── Ctrl+C: pausar → salir ─────────────────────────────────────────────────
	useInput((_input, key) => {
		if (!key.ctrl) return
		const now = Date.now()
		const isRunning = inputLockRef.current

		if (now - lastCtrlCRef.current < 1500 && !isRunning) {
			// segunda Ctrl+C con el agente ocioso → salir
			cleanupAndExit()
			return
		}

		if (isRunning) {
			const s = sessionRef.current
			if (s) {
				// pausa suave: corta el stream en curso; el Task queda para reanudar
				s.task.cancelCurrentRequest()
			}
			lastCtrlCRef.current = now
			setStatus("paused")
			setPaused(true)
			inputLockRef.current = false // el input se reactiva
			setRows((p) => [
				...p,
				{ key: Date.now(), kind: "system", icon: "⏸", title: "interrumpido — escribe para continuar, Ctrl+C otra vez para salir", color: PALETTE.amber },
			])
			return
		}

		// ocioso: marcar ventana para salir al segundo golpe
		lastCtrlCRef.current = now
		setRows((p) => [...p, { key: Date.now(), kind: "system", icon: "·", title: "Ctrl+C de nuevo para salir", color: PALETTE.slate }])
	})

	function cleanupAndExit() {
		try {
			sessionRef.current?.task.abortTask(true)
		} catch {
			/* ignore */
		}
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
	const showWelcome = rows.length === 0
	const settled = rows.slice(0, -1) // todo menos la última
	const live = rows.length ? rows[rows.length - 1] : null

	return (
		<Box flexDirection="column" width="100%">
			{showWelcome && (
				<WelcomeScreen agentName={agentName} agentEmoji={agentEmoji} provider={provider} model={model} baseUrl={baseUrl} />
			)}

			{/* Filas asentadas → scrollback (no se redibujan) */}
			<Static<Row> items={settled}>
				{(row) => <TranscriptRow key={row.key} row={row} isLast={false} />}
			</Static>

			{/* Frame vivo: última fila (streaming) + "trabajando" */}
			{live && (
				<Box flexDirection="column" marginTop={1}>
					<TranscriptRow row={live} isLast={true} />
					{status === "running" && <WorkingLine paused={paused} />}
				</Box>
			)}

			<Input
				placeholder={`Pregúntale a ${agentName}…  (Shift+Enter = línea, Ctrl+C = pausa/salir)`}
				disabled={inputLockRef.current && status === "running"}
				onSubmit={send}
				onExit={cleanupAndExit}
			/>

			<Box marginTop={1} width="100%">
				<StatusBar status={status} stats={stats} provider={provider} model={model} />
			</Box>
		</Box>
	)
}

/** Línea de "trabajando" con spinner en vivo (se actualiza cada re-render). */
const WorkingLine: React.FC<{ paused: boolean }> = ({ paused }) => {
	const [t, setT] = React.useState(0)
	useEffect(() => {
		if (paused) return
		const id = setInterval(() => setT((x) => x + 1), 80)
		return () => clearInterval(id)
	}, [paused])
	const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
	return (
		<Box flexDirection="row" gap={1} marginTop={1}>
			{!paused && <Text>{`\x1b[38;2;59;130;246m${frames[t % frames.length]}\x1b[0m`}</Text>}
			{paused ? (
				<Text>{dim("pausado — escribe para continuar")}</Text>
			) : (
				<Text>{dim(`${agentNameLabel} trabajando… (Ctrl+C para interrumpir)`)}</Text>
			)}
		</Box>
	)
}

const agentNameLabel = getConfig().agent.name

// keep host import type-only (evita runtime coupling)
export type { CliTaskHost }
