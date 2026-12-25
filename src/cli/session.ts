/**
 * session.ts — detener y reanudar una tarea (C33.09, 2026-12-23)
 *
 * Mismo mecanismo que `cancelTask` de la extensión. `cancelCurrentRequest()` solo
 * no detiene al agente: el motor lo toma por un corte de red y reintenta. Hay que
 * abortar la tarea (y el comando en curso); para continuar se crea otra instancia
 * con el mismo historial, que pregunta `resume_task`.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Task = any

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Detiene petición, comando y bucle. Resuelve cuando el historial quedó guardado. */
export async function stopTask(task: Task): Promise<void> {
	const hadCommand = !!task.terminalProcess
	task.abortReason = "user_cancelled"
	try {
		if (hadCommand) task.handleTerminalOperation("abort")
	} catch {
		/* el proceso ya terminó */
	}
	task.cancelCurrentRequest()
	const aborted = Promise.resolve(task.abortTask()).catch(() => {})
	task.abandoned = true

	const limit = Date.now() + 3000
	while (task.isStreaming && !task.didFinishAbortingStream && !task.isWaitingForFirstChunk && Date.now() < limit) {
		await sleep(50)
	}
	await aborted
	// El motor mata el árbol de procesos de forma asíncrona: no salir antes.
	if (hadCommand) await sleep(300)
}

/** true si la tarea alcanzó a guardar conversación (si no, se empieza de nuevo). */
export const canResume = (task: Task, historyItem: unknown): boolean =>
	!!historyItem && Array.isArray(task.apiConversationHistory) && task.apiConversationHistory.length > 0
