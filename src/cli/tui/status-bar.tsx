/**
 * StatusBar — barra inferior (C14)
 *
 * Muestra estado en vivo: modo, tokens (in/out), contexto usado y costo.
 * Se alimenta del evento `TaskTokenUsageUpdated`.
 */

import React from "react"
import { Box, Text } from "ink"
import { PALETTE, paint, dim } from "./theme"

export interface TokenStats {
	tokensIn: number
	tokensOut: number
	contextTokens: number
	cost: number
}

interface Props {
	status: "idle" | "running" | "paused" | "error"
	stats: TokenStats
	provider: string
	model: string
}

const fmtCost = (n: number): string =>
	Math.abs(n) < 0.001 ? "0.0000" : n.toFixed(4)

export const StatusBar: React.FC<Props> = ({ status, stats, provider, model }) => {
	const statusMap = {
		idle: [PALETTE.slate, "● listo"],
		running: [PALETTE.renavy, "● trabajando"],
		paused: [PALETTE.amber, "● pausado (Ctrl+C para seguir)"],
		error: [PALETTE.coral, "● error"],
	} as const
	const [c, label] = statusMap[status]

	return (
		<Box
			borderStyle="round"
			borderColor={PALETTE.border}
			paddingX={1}
			flexDirection="row"
			justifyContent="space-between"
		>
			<Text>
				{paint(c, label)}
				{dim(`  ·  ${provider} / ${model}`)}
			</Text>
			<Text>
				{dim(`in ${stats.tokensIn.toLocaleString()}  out ${stats.tokensOut.toLocaleString()}  ctx ${
					stats.contextTokens.toLocaleString()
				}  ·  $${fmtCost(stats.cost)}`)}
			</Text>
		</Box>
	)
}
