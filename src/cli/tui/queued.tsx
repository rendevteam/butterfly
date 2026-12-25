/** Queued — mensajes escritos mientras el agente trabaja (C35.05, 2026-12-23) */

import React from "react"
import { Box, Text } from "ink"
import { PALETTE } from "./theme"

const MAX_SHOWN = 3
const shownCount = (count: number, rows: number) => (rows < 24 ? 0 : Math.min(count, MAX_SHOWN))

/** Líneas que ocupa: margen, encabezado y mensajes. */
export const queuedLines = (count: number, rows: number): number => (count ? 2 + shownCount(count, rows) : 0)

export const Queued: React.FC<{ messages: string[]; rows: number }> = ({ messages, rows }) => {
	const shown = messages.slice(0, shownCount(messages.length, rows))
	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			<Text color={PALETTE.amber} wrap="truncate-end">
				{`En cola: ${messages.length} · se entrega en la próxima pausa del agente · ↑ para editar`}
			</Text>
			{shown.map((m, i) => (
				<Text key={i} color={PALETTE.slate} wrap="truncate-end">
					{`  › ${m.replace(/\s+/g, " ")}`}
				</Text>
			))}
		</Box>
	)
}
