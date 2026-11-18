/**
 * TranscriptRow — pinta una fila del transcript (C14)
 *
 * Equivalente en ink de un "ChatRow" de la webview: icono + título + cuerpo
 * (opcional, colapsable por longitud) + estado. Streaming → spinner en vivo.
 */

import React from "react"
import { Box, Text } from "ink"
import { PALETTE, paint, dim, bold } from "./theme"
import type { Row } from "./rows"

const MAX_BODY_LINES = 8

interface Props {
	row: Row
	isLast: boolean // la fila más reciente del transcript
}

export const TranscriptRow: React.FC<Props> = ({ row, isLast }) => {
	const showSpinner = row.streaming && isLast
	const titleText = row.kind === "assistant" || row.kind === "completion"
		? row.title // prosa: sin prefijo
		: (showSpinner ? ` ${spin(isLast)}` : "") + row.title

	return (
		<Box flexDirection="column" marginTop={row.kind === "assistant" || row.kind === "completion" ? 1 : 0}>
			{row.kind === "assistant" || row.kind === "completion" ? (
				<ProseRow row={row} showSpinner={showSpinner} />
			) : (
				<Box flexDirection="row" gap={1}>
					<Text>{paint(row.color, row.icon.padEnd(2))}</Text>
					<Box flexDirection="column" flexGrow={1}>
						<Text>
							{paint(row.color, titleText)}
							{statusSuffix(row)}
						</Text>
						{row.body && (
							<Body content={row.body} language={row.bodyLanguage ?? "text"} color={row.color} />
						)}
					</Box>
				</Box>
			)}
		</Box>
	)
}

/** Fila de prosa (modelo): icono del agente + texto, con sangría en el 2º renglón. */
const ProseRow: React.FC<{ row: Row; showSpinner: boolean }> = ({ row, showSpinner }) => {
	const accent = row.kind === "completion" ? PALETTE.mint : PALETTE.renavy
	const label = row.kind === "completion" ? "completado" : "Ren"
	return (
		<Box flexDirection="column">
			<Box flexDirection="row" gap={1}>
				<Text>
					{bold(accent, row.icon.padEnd(2))}
					{bold(accent, label)}
					{showSpinner ? ` ${spin(true)}` : ""}
				</Text>
			</Box>
			<Box flexDirection="column">
				{wrap(row.title).map((line, i) => (
					<Text key={i}>
						{"  "}
						{paint(row.color, line)}
					</Text>
				))}
			</Box>
		</Box>
	)
}

/** Cuerpo (diff/código/texto) recortado a N líneas. */
const Body: React.FC<{ content: string; language: string; color: string }> = ({
	content,
	language,
	color,
}) => {
	const lines = content.replace(/\n+$/, "").split("\n")
	const shown = lines.slice(0, MAX_BODY_LINES)
	const hidden = lines.length - shown.length
	const c = language === "diff" ? PALETTE.slate : color
	return (
		<Box flexDirection="column">
			{shown.map((l, i) => (
				<Text key={i}>
					{dim("   ")}
					{paint(c, l || " ")}
				</Text>
			))}
			{hidden > 0 && <Text>{dim(`   … +${hidden} líneas`)}</Text>}
		</Box>
	)
}

/** Sufijo de estado (✓ / ✗ / ·) para filas no-prosa. */
function statusSuffix(row: Row): string {
	if (row.status === "done") return `  ${paint(PALETTE.mint, "✓")}`
	if (row.status === "error") return `  ${paint(PALETTE.coral, "✗")}`
	if (row.status === "cancelled") return `  ${paint(PALETTE.amber, "⏸")}`
	return ""
}

/** Wrap simple a ~90 cols para prosa (respetando \n). */
function wrap(text: string, width = 92): string[] {
	const out: string[] = []
	for (const raw of (text ?? "").split("\n")) {
		if (raw.length <= width) {
			out.push(raw)
			continue
		}
		let s = raw
		while (s.length > width) {
			let cut = s.lastIndexOf(" ", width)
			if (cut < width * 0.4) cut = width
			out.push(s.slice(0, cut))
			s = s.slice(cut).replace(/^ /, "")
		}
		out.push(s)
	}
	return out
}

let tick = 0
/** Spinner de 1 cuadro (se actualiza con el re-render del frame). */
function spin(_active: boolean): string {
	const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
	return paint(PALETTE.renavy, frames[tick++ % frames.length])
}
