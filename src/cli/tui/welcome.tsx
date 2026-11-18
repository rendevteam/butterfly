/**
 * WelcomeScreen — splash de bienvenida (C14)
 *
 * Encabezado limpio (sin ASCII art): nombre del agente + tagline, bloque de
 * conexión (provider/modelo/endpoint) y una guía de teclado alineada a la
 * izquierda. Se muestra bajo el input cuando no hay conversación todavía.
 */

import React from "react"
import { Box, Text } from "ink"
import { PALETTE, paint, bold, dim } from "./theme"

interface WelcomeProps {
	agentName: string
	agentEmoji: string
	provider: string
	model: string
	baseUrl: string
}

export const WelcomeScreen: React.FC<WelcomeProps> = ({
	agentName,
	agentEmoji,
	provider,
	model,
	baseUrl,
}) => {
	return (
		<Box flexDirection="column" alignItems="flex-start" marginTop={1} gap={1}>
			{/* Cabecera: nombre + emoji + tagline */}
			<Text>
				{agentEmoji} {bold(PALETTE.mint, agentName)}{" "}
				{dim("· asistente agéntico")}
			</Text>

			{/* Bloque de conexión (provider / modelo / endpoint) */}
			<Box flexDirection="column">
				<InfoRow label="provider" value={provider} />
				<InfoRow label="model" value={model} />
				<InfoRow label="endpoint" value={baseUrl} muted />
			</Box>

			{/* Guía de teclado + comandos */}
			<Box flexDirection="column">
				<Tip k="Enter" v="enviar" />
				<Tip k="Shift+Enter" v="nueva línea" />
				<Tip k="Ctrl+C" v="interrumpir · de nuevo: salir" />
				<Tip k="/help" v="comandos" />
				<Tip k="/model" v="cambiar modelo" />
				<Tip k="/clear" v="limpiar conversación" />
			</Box>
		</Box>
	)
}

/** Fila "label value" con etiqueta fija (alineación estable). */
const InfoRow: React.FC<{ label: string; value: string; muted?: boolean }> = ({
	label,
	value,
	muted,
}) => (
	<Text>
		{"  "}
		{dim(`${label.padEnd(9)}`)}
		{muted ? dim(value) : paint(PALETTE.cyan, value)}
	</Text>
)

/** Fila de atajo: tecla (ancho fijo) + descripción. */
const Tip: React.FC<{ k: string; v: string }> = ({ k, v }) => (
	<Text>
		{"  "}
		{paint(PALETTE.renavy, k.padEnd(12))}
		{dim(v)}
	</Text>
)
