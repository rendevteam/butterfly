/**
 * TranscriptRow — pinta una fila del transcript (C14, C33.01)
 *
 * Equivalente en ink de un "ChatRow" de la webview: icono + título + cuerpo
 * (opcional, colapsable por longitud) + estado. Streaming → spinner en vivo.
 *
 * C33.01 (2026-12-23): identidad del agente. Las filas del agente llevan a la
 * izquierda el "hilo conductor" (borde vertical en el color elegido), igual que
 * en la extensión. El espacio entre bloques va DENTRO del borde (paddingTop)
 * para que la línea sea continua. Las filas del usuario no llevan hilo.
 */

import React from "react"
import { Box, Text, useStdout } from "ink"
import { PALETTE, paint, dim, bold } from "./theme"
import { liveTextLines, tailLines } from "./live-window"
import { currentRowContext, type Row, type RowContext } from "./rows"

const MAX_BODY_LINES = 8

interface Props {
	row: Row
	isLast: boolean // la fila más reciente del transcript
	ctx?: RowContext
	/** C35.05: líneas que ocupan de más el campo de texto, su menú y la cola. */
	reserved?: number
	/** C35.09: razonamiento oculto en /settings. */
	hidden?: boolean
}

export const TranscriptRow: React.FC<Props> = ({ row, isLast, ctx = currentRowContext(), reserved = 0, hidden }) => {
	const { stdout } = useStdout()
	const showSpinner = row.streaming && isLast
	// C33.07: la fila viva se recorta a lo que cabe en la terminal; asentada, va completa.
	const maxLines = isLast ? liveTextLines((stdout?.rows ?? 24) - reserved) : undefined
	const columns = stdout?.columns ?? 80
	const title = trimBlank(row.title)
	const isProse = row.kind === "assistant" || row.kind === "completion"

	if (hidden) return null
	if (row.kind === "user") {
		return (
			<Box flexDirection="row" gap={1} marginTop={1}>
				<Box flexShrink={0}>
					<Text>{bold(PALETTE.user, "›")}</Text>
				</Box>
				<Box flexDirection="column" flexGrow={1} flexShrink={1} flexBasis={0}>
					{(row.title ?? "").split("\n").map((line, i) => (
						<Text key={i} color={PALETTE.user}>
							{line}
						</Text>
					))}
				</Box>
			</Box>
		)
	}

	// Hilo (2) + icono y espacio (3) + spinner (2)
	const shownTitle = maxLines ? tailLines(title, columns - 7, maxLines) : title
	const titleText = (showSpinner ? `${spin(ctx.accent)} ` : "") + shownTitle
	const bodyLines = Math.min(MAX_BODY_LINES, maxLines ? Math.max(0, maxLines - 1) : MAX_BODY_LINES)

	return (
		<Box
			flexDirection="column"
			borderStyle="single"
			borderTop={false}
			borderRight={false}
			borderBottom={false}
			borderColor={ctx.accent}
			paddingLeft={1}
			paddingTop={isProse ? 1 : 0}>
			{isProse ? (
				<ProseRow row={row} text={maxLines ? tailLines(title, columns - 2, maxLines) : title} showSpinner={showSpinner} ctx={ctx} />
			) : (
				<Box flexDirection="row" gap={1}>
					{/* C33.07: el icono no se encoge. Si Yoga le quita una columna, el texto sale
					    1 más ancho que la terminal, la línea se parte y ink borra de menos en
					    cada fotograma (fila "💭 …" repetida). */}
					<Box flexShrink={0}>
						<Text>{paint(row.color, row.icon)}</Text>
					</Box>
					<Box flexDirection="column" flexGrow={1} flexShrink={1} flexBasis={0}>
						<Text color={row.color}>
							{titleText}
							{statusSuffix(row)}
						</Text>
						{row.body && bodyLines > 0 && (
							<Body content={row.body} language={row.bodyLanguage ?? "text"} color={row.color} maxLines={bodyLines} live={isLast} />
						)}
					</Box>
				</Box>
			)}
		</Box>
	)
}

/** Fila de prosa (modelo): icono + nombre del agente, texto con wrap de ink. */
const ProseRow: React.FC<{ row: Row; text: string; showSpinner?: boolean; ctx: RowContext }> = ({ row, text, showSpinner, ctx }) => {
	const done = row.kind === "completion"
	const accent = done ? PALETTE.mint : ctx.accent
	const icon = done ? "✅" : ctx.agentEmoji
	const label = done ? `${ctx.agentName} · tarea completada` : ctx.agentName
	return (
		<Box flexDirection="column">
			<Text>
				{icon} {bold(accent, label)}
				{showSpinner ? ` ${spin(ctx.accent)}` : ""}
			</Text>
			<Text color={row.color}>{text}</Text>
		</Box>
	)
}

/** Cuerpo (diff/código/texto) recortado a N líneas. */
const Body: React.FC<{ content: string; language: string; color: string; maxLines: number; live: boolean }> = ({
	content,
	language,
	color,
	maxLines,
	live,
}) => {
	const lines = content.replace(/\n+$/, "").split("\n")
	const shown = lines.slice(0, maxLines)
	const hidden = lines.length - shown.length
	const c = language === "diff" ? PALETTE.slate : color
	return (
		<Box flexDirection="column">
			{shown.map((l, i) => (
				<Text key={i} color={c} wrap={live ? "truncate-end" : "wrap"}>
					{"   "}
					{l || " "}
				</Text>
			))}
			{hidden > 0 && <Text>{dim(`   … +${hidden} líneas`)}</Text>}
		</Box>
	)
}

/** Quita las líneas en blanco de los extremos (los modelos suelen cerrar con "\n\n"). */
const trimBlank = (s?: string): string => (s ?? "").replace(/^\s*\n|\s+$/g, "")

/** Sufijo de estado (✓ / ✗ / ·) para filas no-prosa. */
function statusSuffix(row: Row): string {
	if (row.status === "done") return `  ${paint(PALETTE.mint, "✓")}`
	if (row.status === "error") return `  ${paint(PALETTE.coral, "✗")}`
	if (row.status === "cancelled") return `  ${paint(PALETTE.amber, "⏸")}`
	return ""
}

let tick = 0
/** Spinner de 1 cuadro (se actualiza con el re-render del frame). */
function spin(color: string): string {
	const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
	return paint(color, frames[tick++ % frames.length])
}
