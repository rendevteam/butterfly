/**
 * SettingsScreen — /settings (C35.09, 2026-12-23)
 *
 * Solo lo esencial, en una lista. Identidad y proveedor reutilizan los formularios del
 * asistente. Cada cambio se guarda al momento. Para añadir un ajuste: una fila en `items`.
 */

import React, { useState } from "react"
import { Box, Text, useInput, useStdout } from "ink"

import {
	INSTRUCTIONS_FILE,
	customContextWindow,
	getConfig,
	readInstructions,
	saveAgent,
	saveProvider,
	writeInstructions,
	writeSettingsFile,
} from "../config"
import { describeApi, hasCustomContext, withContextWindow } from "../providers"
import { type EditorState, keyEdit, moveVertical, viewport } from "./editor"
import { currentIdentity } from "./identity"
import { cleanText } from "./text"
import { PALETTE, bold, dim, paint } from "./theme"
import { ContextField, Naming, ProviderStep } from "./wizard"

interface Props {
	/** Se guardó otro proveedor o modelo. */
	onProvider: () => void
	onClose: () => void
}

type Page = "list" | "identity" | "instructions" | "provider" | "context"

export const SettingsScreen: React.FC<Props> = ({ onProvider, onClose }) => {
	const [page, setPage] = useState<Page>("list")
	const [index, setIndex] = useState(0)
	const [error, setError] = useState<string>()
	// Los valores se leen de config.ts al dibujar: tras guardar hay que dibujar de nuevo.
	const [, redraw] = useState(0)
	const { accent } = currentIdentity()
	const back = () => setPage("list")
	/** Guarda y vuelve a la lista; si falla, lo dice ahí. */
	const save = (action: () => void) => {
		try {
			action()
			setError(undefined)
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e))
		}
		redraw((n) => n + 1)
		back()
	}

	if (page === "identity")
		return <Naming editing initial={getConfig().agent} onBack={back} onContinue={(a) => save(() => saveAgent(a))} />
	if (page === "provider")
		return (
			<ProviderStep
				editing
				accent={accent}
				initialApi={getConfig().apiConfiguration}
				onBack={back}
				onFinish={(api) =>
					save(() => {
						saveProvider(api)
						onProvider()
					})
				}
			/>
		)
	if (page === "context")
		return (
			<Box marginLeft={1} marginTop={1}>
				<ContextField
					accent={accent}
					onBack={back}
					onSave={(n) =>
						save(() => {
							saveProvider(withContextWindow(getConfig().apiConfiguration!, n))
							onProvider()
						})
					}
				/>
			</Box>
		)
	if (page === "instructions")
		return <InstructionsEditor accent={accent} onCancel={back} onSave={(text) => save(() => writeInstructions(text))} />
	return (
		<SettingsList
			accent={accent}
			index={index}
			error={error}
			onIndex={setIndex}
			onOpen={setPage}
			onToggleReasoning={() => save(() => writeSettingsFile({ showReasoning: !getConfig().showReasoning }))}
			onClose={onClose}
		/>
	)
}

const SettingsList: React.FC<{
	accent: string
	index: number
	error?: string
	onIndex: (i: number) => void
	onOpen: (page: Page) => void
	onToggleReasoning: () => void
	onClose: () => void
}> = ({ accent, index, error, onIndex, onOpen, onToggleReasoning, onClose }) => {
	const id = currentIdentity()
	const api = describeApi(getConfig().apiConfiguration)
	const words = readInstructions().trim().split(/\s+/).filter(Boolean).length
	const items: Array<{ label: string; value: string; open?: () => void; toggle?: () => void }> = [
		{ label: "Identidad del agente", value: `${id.emoji} ${id.name}`, open: () => onOpen("identity") },
		{
			label: "Instrucciones personalizadas",
			value: words ? `${words} ${words === 1 ? "palabra" : "palabras"}` : "ninguna",
			open: () => onOpen("instructions"),
		},
		{ label: "Proveedor y modelo", value: `${api.provider} / ${api.model}`, open: () => onOpen("provider") },
		...(hasCustomContext(getConfig().apiConfiguration?.apiProvider)
			? [
					{
						label: "Ventana de contexto",
						value: `${customContextWindow().toLocaleString("es")} tokens`,
						open: () => onOpen("context"),
					},
				]
			: []),
		{
			label: "Razonamiento del agente",
			value: getConfig().showReasoning ? "‹ Visible ›" : "‹ Oculto ›",
			toggle: onToggleReasoning,
		},
	]
	const n = items.length
	const item = items[index]

	useInput((input, key) => {
		if (key.escape) return onClose()
		if (key.upArrow) return onIndex((index - 1 + n) % n)
		if (key.downArrow || key.tab) return onIndex((index + 1) % n)
		if (key.return) return (item.open ?? item.toggle)?.()
		if (key.leftArrow || key.rightArrow || input === " ") return item.toggle?.()
	})

	const width = Math.max(...items.map((i) => i.label.length))
	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			<Text>{bold(accent, "Configuración")}</Text>
			<Box flexDirection="column" marginTop={1}>
				{items.map((it, i) => (
					<Text key={it.label} wrap="truncate-end">
						{i === index ? paint(accent, `❯ ${it.label.padEnd(width)}`) : `  ${it.label.padEnd(width)}`}
						{"   "}
						{i === index ? paint(PALETTE.user, cleanText(it.value)) : dim(cleanText(it.value))}
					</Text>
				))}
			</Box>
			{error && <Text color={PALETTE.coral} wrap="truncate-end">{`✗ No se pudo guardar: ${cleanText(error)}`}</Text>}
			<Box marginTop={1}>
				<Text color={PALETTE.slateDim} wrap="truncate-end">
					{item.open ? "↑/↓ elegir · Enter abrir · Esc volver" : "↑/↓ elegir · ←/→ cambiar · Esc volver"}
				</Text>
			</Box>
		</Box>
	)
}

/** Editor del .md. Mismas teclas que el campo de texto, con Enter como nueva línea. */
const InstructionsEditor: React.FC<{ accent: string; onSave: (text: string) => void; onCancel: () => void }> = ({
	accent,
	onSave,
	onCancel,
}) => {
	const { stdout } = useStdout()
	const [state, setState] = useState<EditorState>(() => {
		const text = readInstructions().trimEnd()
		return { text, pos: text.length }
	})
	const width = Math.max(10, (stdout?.columns ?? 80) - 4)
	// Márgenes, título, ayuda, archivo, avisos ↑/↓ y salto final.
	const maxLines = Math.max(1, Math.min(20, (stdout?.rows ?? 24) - 11))

	useInput((input, key) => {
		if (key.escape) return onSave(state.text)
		if (key.ctrl && input === "x") return onCancel()
		if (key.upArrow || key.downArrow) return setState((s) => moveVertical(s, key.upArrow ? -1 : 1, width) ?? s)
		const change = key.return ? keyEdit("\n", { ...key, return: false } as typeof key) : keyEdit(input, key)
		if (change) setState(change)
	})

	const view = viewport(state, width, maxLines)
	return (
		<Box flexDirection="column" marginLeft={1} marginTop={1}>
			<Text>{bold(accent, "Instrucciones personalizadas")}</Text>
			<Text wrap="truncate-end">{dim("El agente las sigue en todas las tareas.")}</Text>
			<Box flexDirection="column" marginTop={1}>
				{view.hiddenAbove > 0 && <Text color={PALETTE.slateDim}>{`  ↑ ${view.hiddenAbove} líneas más`}</Text>}
				{view.lines.map((l, i) => (
					<Text key={i} wrap="truncate-end">
						{paint(accent, "▎")} {l.before && paint(PALETTE.user, l.before)}
						{l.cursor && paint(accent, "▏")}
						{l.after && paint(PALETTE.user, l.after)}
						{!state.text && dim("Ej.: Responde siempre en español y sé breve.")}
					</Text>
				))}
				{view.hiddenBelow > 0 && <Text color={PALETTE.slateDim}>{`  ↓ ${view.hiddenBelow} líneas más`}</Text>}
			</Box>
			<Box flexDirection="column" marginTop={1}>
				<Text color={PALETTE.slateDim} wrap="truncate-end">
					{"Esc guardar y volver · Ctrl+X salir sin guardar"}
				</Text>
				<Text color={PALETTE.slateDim} wrap="truncate-middle">
					{INSTRUCTIONS_FILE}
				</Text>
			</Box>
		</Box>
	)
}
