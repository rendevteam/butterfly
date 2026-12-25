/**
 * WelcomeScreen — cabecera del chat vacío (C14, C33.01)
 *
 * C33.01 (2026-12-23): identidad del agente (icono, nombre y color elegidos en
 * el wizard) + marca Butterfly; proveedor/modelo/endpoint legibles.
 */

import React from "react"
import { Box, Text } from "ink"
import { PRODUCT_NAME } from "../product"
import { PALETTE, paint, bold, dim } from "./theme"
import type { Identity } from "./identity"
import { cleanText } from "./text"

interface WelcomeProps {
	/** Alto de la terminal. */
	rows: number
	identity: Identity
	provider: string
	model: string
	baseUrl: string
	/** C33.10: última tarea en esta carpeta. */
	last?: { title: string; ago: string }
	/** C35.01: el menú de comandos necesita sitio. */
	menuOpen?: boolean
}

/** C33.09: en terminales bajas se omiten los consejos y los espacios. C35.01: con el menú abierto, antes. */
const showTips = (rows: number, menuOpen: boolean) => rows >= (menuOpen ? 34 : 20)
const roomy = (rows: number) => rows >= 16
export const welcomeLines = (rows: number, hasLast = false, menuOpen = false): number =>
	(showTips(rows, menuOpen) ? 11 : roomy(rows) ? 6 : 4) + (hasLast ? 1 : 0)

export const WelcomeScreen: React.FC<WelcomeProps> = ({ rows, identity, provider, model, baseUrl, last, menuOpen = false }) => (
	<Box flexDirection="column" alignItems="flex-start" marginTop={roomy(rows) ? 1 : 0} gap={roomy(rows) ? 1 : 0}>
		<Text>
			{identity.emoji} {bold(identity.accent, identity.name)} {dim(`· ${PRODUCT_NAME}`)}
		</Text>

		<Box flexDirection="column">
			<InfoRow label="proveedor" value={provider} accent={identity.accent} />
			<InfoRow label="modelo" value={model} accent={identity.accent} />
			<InfoRow label="endpoint" value={baseUrl} accent={identity.accent} muted />
			{last && (
				<InfoRow
					label="continuar"
					value={`/continue · ${last.ago} · ${cleanText(last.title.slice(0, 200))}`}
					accent={identity.accent}
				/>
			)}
		</Box>

		{showTips(rows, menuOpen) && (
			<Box flexDirection="column">
				<Tip k="Ctrl+C" v="interrumpir · de nuevo: salir" accent={identity.accent} />
				<Tip k="/history" v="historial de tareas" accent={identity.accent} />
				<Tip k="/help" v="comandos" accent={identity.accent} />
				<Tip k="/reset-all" v="comenzar desde 0" accent={identity.accent} />
			</Box>
		)}
	</Box>
)

const InfoRow: React.FC<{ label: string; value: string; accent: string; muted?: boolean }> = ({
	label,
	value,
	accent,
	muted,
}) => (
	<Text wrap="truncate-end">
		{"  "}
		{dim(label.padEnd(10))}
		{muted ? dim(value) : paint(accent, value)}
	</Text>
)

const Tip: React.FC<{ k: string; v: string; accent: string }> = ({ k, v, accent }) => (
	<Text>
		{"  "}
		{paint(accent, k.padEnd(12))}
		{dim(v)}
	</Text>
)
