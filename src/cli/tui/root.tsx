/**
 * Root — fases de la TUI (C33.02, 2026-12-23)
 *
 *   wizard → (onFinish) guarda settings.json → chat
 *   chat   → (/reset-all) → reset → wizard
 *
 * Igual que la extensión: sin proveedor configurado, se abre el wizard.
 */

import React, { useEffect, useState } from "react"
import { useApp } from "ink"

import { App } from "./app"
import { Wizard, type WizardResult } from "./wizard"
import { ResetScreen } from "./reset-screen"
import { currentIdentity } from "./identity"
import { getConfig, readSettingsFile, reloadConfig, writeSettingsFile } from "../config"
import { buildCliApiConfiguration, type CliTaskHost } from "../cli-task-host"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Task = any

interface Props {
	host: CliTaskHost
	createTask: (prompt?: string, historyItem?: unknown) => Task
	initialPrompt?: string
	/** C33.10: tarea del historial a abrir ("" = elegir de la lista). */
	resumeId?: string
	startIn: "wizard" | "chat" | "reset"
}

export const Root: React.FC<Props> = ({ host, createTask, initialPrompt, resumeId, startIn }) => {
	const { exit } = useApp()
	const [phase, setPhase] = useState(startIn)
	const [chatKey, setChatKey] = useState(0)
	// C35.07: tamaño nuevo ya estable (ver ink-plugin.mjs). Se vuelve a dibujar con él y, si se
	// limpió la pantalla, la conversación se imprime de nuevo, ajustada al ancho.
	const [, resized] = useState(0)
	const [printing, setPrinting] = useState(0)
	useEffect(() => {
		const onResized = (cleared: boolean) => (cleared ? setPrinting : resized)((n) => n + 1)
		process.stdout.on("ink:resized", onResized)
		return () => void process.stdout.off("ink:resized", onResized)
	}, [])
	// El prompt de argv se envía una sola vez, en el primer chat (también tras el wizard).
	// C33.04: al cambiar de fase se limpia la pantalla ANTES de dibujar la nueva
	// (el transcript anterior queda en <Static> y ensuciaría el wizard).
	const goTo = (next: typeof phase) => {
		process.stdout.write("\x1b[2J\x1b[3J\x1b[H")
		setPhase(next)
	}
	const [pendingPrompt, setPendingPrompt] = useState(initialPrompt)
	const [pendingResume, setPendingResume] = useState(resumeId)
	useEffect(() => {
		if (phase !== "chat") return
		setPendingPrompt(undefined)
		setPendingResume(undefined)
	}, [phase])

	const finishWizard = (r: WizardResult) => {
		writeSettingsFile({
			agent: r.agent,
			apiConfiguration: r.apiConfiguration,
			...(r.language ? { language: r.language } : {}),
			// Formato legacy (C31): se elimina al guardar el nuevo.
			provider: undefined,
			model: undefined,
			baseUrl: undefined,
			apiKey: undefined,
			agentName: undefined,
			agentEmoji: undefined,
			agentColor: undefined,
		})
		reloadConfig()
		host.setApiConfiguration(buildCliApiConfiguration())
		setChatKey((k) => k + 1)
		goTo("chat")
	}

	if (phase === "wizard") {
		return (
			<Wizard
				initialAgent={readSettingsFile().agent}
				initialApi={getConfig().apiConfiguration}
				onFinish={finishWizard}
				onCancel={() => exit()}
			/>
		)
	}

	if (phase === "reset") {
		return (
			<ResetScreen
				accent={currentIdentity().accent}
				onCancel={() => exit()}
				onDone={() => goTo("wizard")}
			/>
		)
	}

	return (
		<App
			key={chatKey}
			printing={printing}
			host={host}
			createTask={createTask}
			initialPrompt={pendingPrompt}
			resumeId={pendingResume}
			onResetDone={() => goTo("wizard")}
		/>
	)
}
