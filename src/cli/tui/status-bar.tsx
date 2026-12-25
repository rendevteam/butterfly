/**
 * StatusBar — barra inferior (C14, C35.08)
 *
 * Estado (solo un punto de color), modelo y contexto usado. Los tokens llegan del
 * evento `TaskTokenUsageUpdated`; la ventana de contexto, del modelo (context-window.ts).
 */

import React from "react"
import { Box, Text } from "ink"
import { formatWindow } from "./context-window"
import { PALETTE, colorEnabled, paint, dim } from "./theme"

export type Status = "idle" | "running" | "paused" | "waiting" | "error"

/** C35.08: color fijo por estado (no el del agente, que podría ser el de otro estado). */
const STATUS: Record<Status, { color: string; label: string }> = {
	idle: { color: PALETTE.mint, label: "listo" },
	running: { color: PALETTE.amber, label: "trabajando" },
	waiting: { color: PALETTE.violet, label: "espera tu respuesta" },
	paused: { color: PALETTE.slate, label: "interrumpido" },
	error: { color: PALETTE.coral, label: "error" },
}

/** Mismo umbral de aviso que la cabecera de la tarea en VS Code. */
const CONTEXT_WARNING = 75

interface Props {
	status: Status
	provider: string
	model: string
	contextWindow: number
	contextPercent: number
}

export const StatusBar: React.FC<Props> = ({ status, provider, model, contextWindow, contextPercent }) => {
	const { color, label } = STATUS[status]
	const percent = `${contextPercent}%`
	return (
		<Box
			borderStyle="round"
			borderColor={PALETTE.border}
			paddingX={1}
			flexGrow={1}
			flexDirection="row"
			justifyContent="space-between"
		>
			{/* C33.01: el bloque izquierdo se trunca (no se pega al derecho en ventanas angostas) */}
			<Box flexShrink={1} marginRight={2}>
				<Text wrap="truncate-end">
					{paint(color, "●")}
					{/* Sin colores (NO_COLOR) el punto no dice nada: se escribe el estado. */}
					{colorEnabled ? "" : ` ${label}`}
					{dim(`  ${provider} / ${model}`)}
				</Text>
			</Box>
			{contextWindow > 0 && (
				<Box flexShrink={0}>
					<Text>
						{contextPercent >= CONTEXT_WARNING ? paint(PALETTE.coral, percent) : dim(percent)}
						{dim(` de ${formatWindow(contextWindow)}`)}
					</Text>
				</Box>
			)}
		</Box>
	)
}
