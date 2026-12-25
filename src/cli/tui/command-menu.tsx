/** CommandMenu — lista navegable bajo el campo de texto (C35.01, 2026-12-23) */

import React from "react"
import { Box, Text } from "ink"
import type { MenuItem } from "./commands"
import { cleanText, textWidth } from "./text"
import { PALETTE, dim } from "./theme"

interface Props {
	items: MenuItem[]
	index: number
	/** Opciones visibles a la vez. */
	size: number
	accent: string
	/** Aviso en lugar de las opciones (cargando, error). */
	notice?: string
}

/** Líneas que ocupa además de las opciones: margen, avisos ↑/↓ y ayuda de teclas. */
export const MENU_CHROME = 4

const firstVisible = (count: number, index: number, size: number) =>
	Math.max(0, Math.min(index - Math.floor(size / 2), count - size))

/** Líneas que ocupa el menú (C35.05: la fila viva le hace sitio). */
export function menuLines(count: number, index: number, size: number, notice: boolean): number {
	const start = firstVisible(count, index, size)
	return 1 + Number(notice) + Math.min(size, count) + Number(start > 0) + Number(start + size < count) + Number(count > 0)
}

export const CommandMenu: React.FC<Props> = ({ items, index, size, accent, notice }) => {
	const start = firstVisible(items.length, index, size)
	const labelWidth = Math.min(40, Math.max(0, ...items.map((i) => textWidth(i.label))))
	return (
		<Box flexDirection="column" marginTop={1}>
			{notice && (
				<Text color={PALETTE.slate} wrap="truncate-end">
					{`  ${cleanText(notice)}`}
				</Text>
			)}
			{start > 0 && <Text color={PALETTE.slateDim}>{`  ↑ ${start} más`}</Text>}
			{items.slice(start, start + size).map((item, i) => {
				const active = start + i === index
				const pad = " ".repeat(Math.max(0, labelWidth - textWidth(item.label)))
				return (
					<Text key={item.value} color={active ? accent : PALETTE.slate} wrap="truncate-end">
						{`${active ? "❯ " : "  "}${cleanText(item.label)}${pad}  `}
						{dim(item.hint)}
					</Text>
				)
			})}
			{start + size < items.length && <Text color={PALETTE.slateDim}>{`  ↓ ${items.length - start - size} más`}</Text>}
			{items.length > 0 && (
				<Text color={PALETTE.slateDim} wrap="truncate-end">
					{"  ↑/↓ elegir · Enter aceptar · Tab completar · Esc cerrar"}
				</Text>
			)}
		</Box>
	)
}
