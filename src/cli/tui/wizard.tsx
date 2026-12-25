/**
 * Wizard — instalación inicial del CLI (C33.02, 2026-12-23)
 *
 * Réplica del onboarding de la extensión (WelcomeViewProvider + AgentNamingStep):
 *   1. landing   → bienvenida (texto adaptado a la terminal, sin Modo Lite)
 *                  o "Importar configuración" (JSON exportado por la extensión)
 *   2. naming    → nombre, icono, color del hilo conductor, vista previa
 *   3. provider  → proveedor → campos → prueba de conexión + modelo
 *
 * Teclado: ↑/↓ o Tab mueven el foco · ←/→ eligen en una fila · Enter confirma ·
 * Esc vuelve atrás. Ctrl+C sale sin guardar.
 */

import React, { useEffect, useMemo, useState } from "react"
import { Box, Text, useInput, useStdout } from "ink"
import type { ProviderSettings } from "@ren-code/types"

import { PALETTE, paint, bold, dim } from "./theme"
import { AGENT_COLORS, AGENT_ICONS, AGENT_NAME_MAX, identityFrom } from "./identity"
import { TranscriptRow } from "./transcript-row"
import type { RowContext } from "./rows"
import { wordBefore } from "./editor"
import {
	PROVIDERS,
	describeApi,
	describeConnectionError,
	findProvider,
	hasCustomContext,
	parseContextWindow,
	toProviderSettings,
	withContextWindow,
	type ProviderDef,
} from "../providers"
import { DEFAULT_IMPORT_PATH, importExtensionSettings, type ImportedSettings } from "../import-settings"
import { DEFAULT_AGENT, customContextWindow, type CliAgentConfig } from "../config"

export interface WizardResult {
	agent: Partial<CliAgentConfig>
	apiConfiguration: ProviderSettings
	/** C33.06: solo al importar. */
	language?: string
}

interface Props {
	initialAgent?: Partial<CliAgentConfig>
	initialApi?: ProviderSettings
	onFinish: (result: WizardResult) => void
	onCancel: () => void
}

type Step = "landing" | "import" | "naming" | "provider"

export const Wizard: React.FC<Props> = ({ initialAgent, initialApi, onFinish, onCancel }) => {
	const [step, setStep] = useState<Step>("landing")
	const [agent, setAgent] = useState<Partial<CliAgentConfig>>(initialAgent ?? {})

	useInput((input, key) => {
		if (key.ctrl && input === "c") onCancel()
	})

	if (step === "landing") return <Landing onContinue={() => setStep("naming")} onImport={() => setStep("import")} />
	if (step === "import")
		return (
			<ImportStep
				onBack={() => setStep("landing")}
				onFinish={(r) =>
					onFinish({ agent: r.agent, apiConfiguration: r.apiConfiguration, language: r.language })
				}
			/>
		)
	if (step === "naming")
		return (
			<Naming
				initial={agent}
				onBack={() => setStep("landing")}
				onContinue={(a) => {
					setAgent(a)
					setStep("provider")
				}}
			/>
		)
	return (
		<ProviderStep
			accent={identityFrom(agent).accent}
			initialApi={initialApi}
			onBack={() => setStep("naming")}
			onFinish={(api) => onFinish({ agent, apiConfiguration: api })}
		/>
	)
}

// ──────────────────────────────────────────────────────────────────────────────
// Piezas comunes
// ──────────────────────────────────────────────────────────────────────────────

/** C33.09: en terminales bajas, sin espacios (y en las muy bajas, sin descripciones). */
function useCompact(): { compact: boolean; tight: boolean } {
	const rows = useStdout().stdout?.rows ?? 24
	return { compact: rows < 32, tight: rows < 24 }
}

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const { compact } = useCompact()
	return (
		<Box flexDirection="column" paddingX={1} paddingY={compact ? 0 : 1} gap={compact ? 0 : 1}>
			{children}
		</Box>
	)
}

const Heading: React.FC<{ icon: string; text: string; color?: string }> = ({ icon, text, color = PALETTE.mint }) => (
	<Text>
		{icon} {bold(color, text)}
	</Text>
)

/** Botón de texto: resaltado con el acento cuando tiene foco. */
const Btn: React.FC<{ label: string; focused: boolean; primary?: boolean; accent: string }> = ({
	label,
	focused,
	primary,
	accent,
}) => {
	const text = ` ${label} `
	if (focused) return <Text inverse>{paint(primary ? accent : PALETTE.user, text)}</Text>
	return <Text>{primary ? paint(accent, `[${label}]`) : dim(`[${label}]`)}</Text>
}

const Hint: React.FC<{ text: string }> = ({ text }) => <Text>{dim(text)}</Text>

/** Entrada de una línea (cursor al final). `mask` para secretos. */
const LineInput: React.FC<{
	value: string
	focused: boolean
	mask?: boolean
	placeholder?: string
	accent: string
}> = ({ value, focused, mask, placeholder, accent }) => {
	const shown = mask ? "•".repeat(value.length) : value
	return (
		<Text>
			{paint(focused ? accent : PALETTE.slateDim, focused ? "❯ " : "  ")}
			{/* C33.04: con el campo vacío, el cursor va ANTES del placeholder (no parece escrito) */}
			{shown ? paint(PALETTE.user, shown) : ""}
			{focused ? paint(accent, "▏") : ""}
			{shown ? "" : paint(PALETTE.slateDim, placeholder ?? "")}
		</Text>
	)
}

/** Aplica una tecla a un texto de una línea. Devuelve undefined si no la consume. */
function editLine(value: string, input: string, key: any, max = 2048): string | undefined {
	if (key.backspace || key.delete) return [...value].slice(0, -1).join("")
	// C33.09: Ctrl+Retroceso borra la palabra; Ctrl+U, todo.
	if (key.ctrl && input === "w") return value.slice(0, value.length - wordBefore(value))
	if (key.ctrl && input === "u") return ""
	if (input && !key.ctrl && !key.meta && !key.return && !key.tab && !key.escape) {
		const clean = input.replace(/[\r\n\t]/g, "")
		if (clean && clean.charCodeAt(0) >= 32) return (value + clean).slice(0, max)
	}
	return undefined
}

// ──────────────────────────────────────────────────────────────────────────────
// 1. Bienvenida
// ──────────────────────────────────────────────────────────────────────────────

const Landing: React.FC<{ onContinue: () => void; onImport: () => void }> = ({ onContinue, onImport }) => {
	const [importFocused, setImportFocused] = useState(false)
	useInput((_input, key) => {
		if (key.upArrow || key.downArrow || key.tab) return setImportFocused((v) => !v)
		if (key.return) return importFocused ? onImport() : onContinue()
	})
	return (
		<Frame>
			<Heading icon="🦋" text="¡Te damos la bienvenida!" />
			<Text wrap="wrap">
				{
					"Butterfly es tu agente de programación en la terminal: planifica, escribe código, depura y ejecuta tareas contigo, paso a paso."
				}
			</Text>
			<Box>
				<Btn
					label="¡Dale personalidad a tu asistente!"
					focused={!importFocused}
					primary
					accent={PALETTE.mint}
				/>
			</Box>
			<Text>
				{importFocused ? paint(PALETTE.mint, "❯ Importar configuración") : dim("  Importar configuración")}
			</Text>
			<Hint text="↑/↓ o Tab: moverse · Enter: continuar · Ctrl+C: salir" />
		</Frame>
	)
}

/** C33.06 (2026-12-23): importa el JSON exportado por la extensión. */
const ImportStep: React.FC<{ onBack: () => void; onFinish: (r: ImportedSettings) => void }> = ({
	onBack,
	onFinish,
}) => {
	const [file, setFile] = useState("")
	const [error, setError] = useState<string>()
	const [result, setResult] = useState<ImportedSettings>()

	useInput((input, key) => {
		if (result) {
			if (key.escape) return setResult(undefined)
			if (key.return) onFinish(result)
			return
		}
		if (key.escape) return onBack()
		if (key.return) {
			try {
				setResult(importExtensionSettings(file.trim() || DEFAULT_IMPORT_PATH))
				setError(undefined)
			} catch (err) {
				setError((err as Error).message)
			}
			return
		}
		const next = editLine(file, input, key)
		if (next !== undefined) {
			setFile(next)
			setError(undefined)
		}
	})

	const accent = PALETTE.mint
	const id = result && identityFrom(result.agent)
	const api = result && describeApi(result.apiConfiguration)
	return (
		<Frame>
			<Heading icon="📥" text="Importar configuración" />
			{result && id && api ? (
				<>
					<Box flexDirection="column">
						<Text>{paint(accent, "✓ Configuración lista para importar")}</Text>
						<Text>{`${dim("Perfil     ")}${result.profileName}`}</Text>
						<Text>{`${dim("Asistente  ")}${id.emoji} ${bold(id.accent, id.name)}`}</Text>
						<Text>{`${dim("Proveedor  ")}${api.provider}`}</Text>
						<Text>{`${dim("Modelo     ")}${api.model}`}</Text>
					</Box>
					{result.warnings.length > 0 && (
						<Text color={PALETTE.amber}>{result.warnings.map((w) => `⚠ ${w}`).join("\n")}</Text>
					)}
					<Box>
						<Btn label="Finalizar" focused primary accent={accent} />
					</Box>
					<Hint text="Enter: guardar y comenzar · Esc: elegir otro archivo" />
				</>
			) : (
				<>
					<Text wrap="wrap">
						{
							"En VS Code, abre Configuración → Exportar Configuración, pulsa Exportar e indica aquí la ruta del archivo."
						}
					</Text>
					<Box flexDirection="column">
						<Text>{bold(accent, "Ruta del archivo")}</Text>
						<LineInput value={file} focused placeholder={DEFAULT_IMPORT_PATH} accent={accent} />
					</Box>
					{error && <Text color={PALETTE.coral}>{`✗ No se pudo importar: ${error}`}</Text>}
					<Hint text="Enter: importar · Esc: atrás" />
				</>
			)}
		</Frame>
	)
}

// ──────────────────────────────────────────────────────────────────────────────
// 2. Personalidad
// ──────────────────────────────────────────────────────────────────────────────

const NAMING_FOCUS = ["name", "icon", "skip", "color", "preview", "back", "continue"] as const
type NamingFocus = (typeof NAMING_FOCUS)[number]

export const Naming: React.FC<{
	initial: Partial<CliAgentConfig>
	/** C35.09: desde /settings: sin presentación ni "Omitir", y termina guardando. */
	editing?: boolean
	onBack: () => void
	onContinue: (a: Partial<CliAgentConfig>) => void
}> = ({ initial, editing = false, onBack, onContinue }) => {
	const [name, setName] = useState(initial.name ?? "")
	const [iconIdx, setIconIdx] = useState(
		Math.max(
			0,
			AGENT_ICONS.findIndex((i) => i.slug === initial.icon),
		),
	)
	const [colorIdx, setColorIdx] = useState(
		Math.max(
			0,
			AGENT_COLORS.findIndex((c) => c.slug === initial.color),
		),
	)
	const [focus, setFocus] = useState<NamingFocus>("name")
	const [showPreview, setShowPreview] = useState(false)
	const tight = useCompact().tight || editing

	const icon = AGENT_ICONS[iconIdx]
	const color = AGENT_COLORS[colorIdx]
	const id = identityFrom({ name, icon: icon.slug, color: color.slug })
	const accent = id.accent

	const move = (d: 1 | -1) => {
		const order = NAMING_FOCUS.filter((f) => !(editing && f === "skip"))
		setFocus(order[(order.indexOf(focus) + d + order.length) % order.length])
	}

	// Igual que la extensión: los defaults se guardan como "sin valor".
	const finish = () =>
		onContinue({
			name: name.trim() || undefined,
			icon: icon.slug === DEFAULT_AGENT.icon ? undefined : icon.slug,
			color: color.slug === DEFAULT_AGENT.color ? undefined : color.slug,
		})

	useInput((input, key) => {
		if (key.escape) return onBack()
		if (key.tab) return move(key.shift ? -1 : 1)
		if (key.upArrow) return move(-1)
		if (key.downArrow) return move(1)
		if (focus === "name") {
			if (key.return) return move(1)
			const next = editLine(name, input, key, AGENT_NAME_MAX)
			if (next !== undefined) setName(next)
			return
		}
		if (focus === "icon" || focus === "color") {
			const n = focus === "icon" ? AGENT_ICONS.length : AGENT_COLORS.length
			const set = focus === "icon" ? setIconIdx : setColorIdx
			if (key.leftArrow) set((i) => (i - 1 + n) % n)
			if (key.rightArrow) set((i) => (i + 1) % n)
			if (key.return) move(1)
			return
		}
		if (key.leftArrow && focus === "continue") return setFocus("back")
		if (key.rightArrow && focus === "back") return setFocus("continue")
		if (!key.return) return
		if (focus === "skip") return onContinue({})
		if (focus === "preview") return setShowPreview((v) => !v)
		if (focus === "back") return onBack()
		if (focus === "continue") return finish()
	})

	const label = (f: NamingFocus, text: string) => (focus === f ? bold(accent, text) : bold(PALETTE.user, text))

	const previewCtx: RowContext = { agentName: id.name, agentEmoji: id.emoji, accent }
	const now = 1

	return (
		<Frame>
			<Heading icon="✨" text={editing ? "Identidad del agente" : "¡Dale personalidad a tu asistente!"} color={accent} />
			{!tight && (
				<Text wrap="wrap">
					{
						"A continuación podrás elegir el nombre para tu compañero en tus aventuras de desarrollo y productividad."
					}
				</Text>
			)}

			<Box flexDirection="column">
				<Text>{label("name", "Nombre de tu asistente")}</Text>
				<LineInput value={name} focused={focus === "name"} placeholder={DEFAULT_AGENT.name} accent={accent} />
				{!tight && <Hint text="Se verá tal cual lo ingreses. Lo puedes modificar más adelante si deseas." />}
			</Box>

			<Box flexDirection="column">
				<Text>{label("icon", "Icono representativo")}</Text>
				{!tight && <Hint text="Elige uno de la paleta. También puedes omitirlo." />}
				<Box flexDirection="row" flexWrap="wrap" columnGap={1}>
					{AGENT_ICONS.map((ic, i) => (
						<Text key={ic.slug}>
							{i === iconIdx
								? paint(focus === "icon" ? accent : PALETTE.user, `[${ic.emoji}]`)
								: ` ${ic.emoji} `}
						</Text>
					))}
				</Box>
				{!editing && <Box>
					{focus === "skip" ? (
						<Text>{paint(accent, "❯ Omitir — Usar defaults")}</Text>
					) : (
						<Text>{dim("  Omitir — Usar defaults")}</Text>
					)}
				</Box>}
			</Box>

			<Box flexDirection="column">
				<Text>{label("color", "Color del hilo conductor")}</Text>
				{!tight && <Hint text="Color de la línea vertical que une los bloques del chat." />}
				<Box flexDirection="row" flexWrap="wrap" columnGap={2}>
					{AGENT_COLORS.map((c, i) => (
						<Text key={c.slug}>
							{paint(c.hex, "●")}{" "}
							{i === colorIdx
								? focus === "color"
									? bold(accent, `[${c.label}]`)
									: bold(PALETTE.user, `[${c.label}]`)
								: dim(c.label)}
						</Text>
					))}
				</Box>
			</Box>

			<Box flexDirection="column">
				<Text>
					{bold(PALETTE.user, "Vista previa")}
					{"  "}
					{focus === "preview" ? paint(accent, "❯ Previsualizar") : dim("Previsualizar")}
				</Text>
				{showPreview && (
					<Box flexDirection="column" marginTop={tight ? 0 : 1}>
						<TranscriptRow
							isLast={false}
							ctx={previewCtx}
							row={{
								key: now,
								kind: "assistant",
								icon: id.emoji,
								title: `${id.name} está leyendo un archivo...`,
								color: PALETTE.user,
							}}
						/>
						<TranscriptRow
							isLast={false}
							ctx={previewCtx}
							row={{
								key: now + 1,
								kind: "tool",
								icon: "✏️",
								title: `${id.name} está editando un archivo. En proceso...`,
								color: PALETTE.amber,
							}}
						/>
					</Box>
				)}
			</Box>

			<Box flexDirection="row" gap={2}>
				<Btn label="Atrás" focused={focus === "back"} accent={accent} />
				<Btn label={editing ? "Guardar" : "Elige tu proveedor"} focused={focus === "continue"} primary accent={accent} />
			</Box>
			<Hint text="↑/↓ o Tab: moverse · ←/→: elegir · Enter: confirmar · Esc: atrás" />
		</Frame>
	)
}

// ──────────────────────────────────────────────────────────────────────────────
// 3. Proveedor
// ──────────────────────────────────────────────────────────────────────────────

type ProviderPhase =
	| { kind: "choose" }
	| { kind: "field"; index: number }
	| { kind: "testing" }
	| { kind: "model"; models: string[] }
	| { kind: "context"; models: string[]; model: string }
	| { kind: "error"; message: string }

export const ProviderStep: React.FC<{
	accent: string
	/** C35.09: desde /settings, sin presentación. */
	editing?: boolean
	initialApi?: ProviderSettings
	onBack: () => void
	onFinish: (api: ProviderSettings) => void
}> = ({ accent, editing = false, initialApi, onBack, onFinish }) => {
	const initialDef = findProvider(initialApi?.apiProvider) ?? findProvider("openai")!
	const [cursor, setCursor] = useState(PROVIDERS.indexOf(initialDef))
	const [def, setDef] = useState<ProviderDef>(initialDef)
	const [values, setValues] = useState<Record<string, string>>(() => seedValues(initialDef, initialApi))
	const [phase, setPhase] = useState<ProviderPhase>({ kind: "choose" })
	const [filter, setFilter] = useState("")
	const [modelCursor, setModelCursor] = useState(0)
	const [manualModel, setManualModel] = useState("")
	const [errorChoice, setErrorChoice] = useState(0)

	/** Modelo elegido: falta la ventana de contexto si el proveedor no la informa. */
	const chooseModel = (model: string, models: string[]) =>
		hasCustomContext(def.id)
			? setPhase({ kind: "context", model, models })
			: onFinish(toProviderSettings(def, values, model))

	const test = () => setPhase({ kind: "testing" })

	useEffect(() => {
		if (phase.kind !== "testing") return
		let alive = true
		def.listModels(values)
			.then((models) => {
				if (!alive) return
				const prev = (initialApi as any)?.[def.modelKey] as string | undefined
				const preferred = prev ?? def.defaultModel
				setFilter("")
				setManualModel("")
				setModelCursor(Math.max(0, models.indexOf(preferred ?? "")))
				setPhase({ kind: "model", models })
			})
			.catch((err: Error) => {
				if (!alive) return
				const msg = describeConnectionError(err)
				setErrorChoice(0)
				setPhase({ kind: "error", message: msg })
			})
		return () => {
			alive = false
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [phase.kind])

	const filtered = useMemo(() => {
		if (phase.kind !== "model") return []
		const f = filter.toLowerCase()
		return f ? phase.models.filter((m) => m.toLowerCase().includes(f)) : phase.models
	}, [phase, filter])

	useInput((input, key) => {
		if (phase.kind === "choose") {
			if (key.escape) return onBack()
			if (key.upArrow) return setCursor((c) => (c - 1 + PROVIDERS.length) % PROVIDERS.length)
			if (key.downArrow) return setCursor((c) => (c + 1) % PROVIDERS.length)
			if (key.return) {
				const d = PROVIDERS[cursor]
				if (d.id !== def.id) {
					setDef(d)
					setValues(seedValues(d, undefined))
				}
				return setPhase({ kind: "field", index: 0 })
			}
			return
		}
		if (phase.kind === "field") {
			const field = def.fields[phase.index]
			if (key.escape)
				return setPhase(phase.index === 0 ? { kind: "choose" } : { kind: "field", index: phase.index - 1 })
			if (key.return) {
				if (!field.optional && !values[field.key]?.trim()) return
				return phase.index + 1 < def.fields.length
					? setPhase({ kind: "field", index: phase.index + 1 })
					: test()
			}
			const next = editLine(values[field.key] ?? "", input, key)
			if (next !== undefined) setValues((v) => ({ ...v, [field.key]: next }))
			return
		}
		if (phase.kind === "error") {
			if (key.escape) return setPhase({ kind: "field", index: def.fields.length - 1 })
			if (key.leftArrow || key.upArrow) return setErrorChoice((c) => (c + 2) % 3)
			if (key.rightArrow || key.downArrow || key.tab) return setErrorChoice((c) => (c + 1) % 3)
			if (!key.return) return
			if (errorChoice === 0) return test()
			if (errorChoice === 1) return setPhase({ kind: "field", index: 0 })
			setFilter("")
			setManualModel("")
			return setPhase({ kind: "model", models: [] })
		}
		if (phase.kind === "model") {
			if (key.escape) return setPhase({ kind: "field", index: def.fields.length - 1 })
			if (phase.models.length === 0) {
				if (key.return && manualModel.trim())
					return chooseModel(manualModel.trim(), [])
				const next = editLine(manualModel, input, key)
				if (next !== undefined) setManualModel(next)
				return
			}
			if (key.upArrow) return setModelCursor((c) => Math.max(0, c - 1))
			if (key.downArrow) return setModelCursor((c) => Math.min(filtered.length - 1, c + 1))
			if (key.return && filtered[modelCursor])
				return chooseModel(filtered[modelCursor], phase.models)
			const next = editLine(filter, input, key, 120)
			if (next !== undefined) {
				setFilter(next)
				setModelCursor(0)
			}
		}
	})

	return (
		<Frame>
			<Heading icon="🧠" text={editing ? "Proveedor y modelo" : "Elige tu proveedor"} color={accent} />
			{!editing && (
				<Text wrap="wrap">
					{
						"Butterfly necesita un proveedor de LLM para funcionar. Elige uno para comenzar, puedes añadir más después."
					}
				</Text>
			)}

			{phase.kind === "choose" ? (
				<Box flexDirection="column">
					{PROVIDERS.map((p, i) => (
						<Text key={p.id}>{i === cursor ? paint(accent, `❯ ${p.label}`) : `  ${p.label}`}</Text>
					))}
					<Box marginTop={1}>
						<Hint text="↑/↓: elegir · Enter: continuar · Esc: atrás" />
					</Box>
				</Box>
			) : (
				<Box flexDirection="column" gap={1}>
					<Text>
						{dim("Proveedor  ")}
						{bold(PALETTE.user, def.label)}
					</Text>

					<Box flexDirection="column">
						{def.fields.map((f, i) => {
							const active = phase.kind === "field" && phase.index === i
							const reached = phase.kind !== "field" || i <= phase.index
							if (!reached) return null
							return (
								<Box key={f.key} flexDirection="column">
									<Text>
										{active ? bold(accent, f.label) : bold(PALETTE.user, f.label)}
										{f.optional ? dim("  (opcional)") : ""}
									</Text>
									<LineInput
										value={values[f.key] ?? ""}
										focused={active}
										mask={f.kind === "secret"}
										placeholder={f.default ?? (f.optional ? "vacío" : "")}
										accent={accent}
									/>
								</Box>
							)
						})}
					</Box>

					{phase.kind === "field" && <Hint text="Enter: siguiente · Esc: atrás" />}

					{phase.kind === "testing" && <Text>{paint(accent, "⠿ Probando conexión…")}</Text>}

					{phase.kind === "error" && (
						<Box flexDirection="column" gap={1}>
							<Text color={PALETTE.coral}>{`✗ No se pudo conectar: ${phase.message}`}</Text>
							<Box flexDirection="row" gap={2}>
								<Btn label="Reintentar" focused={errorChoice === 0} primary accent={accent} />
								<Btn label="Corregir datos" focused={errorChoice === 1} accent={accent} />
								<Btn label="Ingresar modelo a mano" focused={errorChoice === 2} accent={accent} />
							</Box>
							<Hint text="←/→: elegir · Enter: confirmar · Esc: atrás" />
						</Box>
					)}

					{phase.kind === "context" && (
						<>
							<Text>
								{dim("Modelo  ")}
								{bold(PALETTE.user, phase.model)}
							</Text>
							<ContextField
								accent={accent}
								onBack={() => setPhase({ kind: "model", models: phase.models })}
								onSave={(n) => {
									// Conserva lo demás de este proveedor (p. ej. lo importado de VS Code).
									const info = initialApi?.apiProvider === def.id ? initialApi.openAiCustomModelInfo : undefined
									const api = toProviderSettings(def, values, phase.model)
									onFinish(withContextWindow({ ...api, ...(info ? { openAiCustomModelInfo: info } : {}) }, n))
								}}
							/>
						</>
					)}

					{phase.kind === "model" && phase.models.length > 0 && (
						<Box flexDirection="column">
							<Text>{paint(PALETTE.mint, `✓ Conexión correcta · ${phase.models.length} modelo(s)`)}</Text>
							<Text>
								{bold(accent, "Modelo")}
								{"  "}
								{dim("filtrar: ")}
								{paint(PALETTE.user, filter)}
								{paint(accent, "▏")}
							</Text>
							<ModelList items={filtered} cursor={modelCursor} accent={accent} />
							<Hint text="Escribe para filtrar · ↑/↓: elegir · Enter: finalizar · Esc: atrás" />
						</Box>
					)}

					{phase.kind === "model" && phase.models.length === 0 && (
						<Box flexDirection="column">
							<Text>{bold(accent, "Modelo")}</Text>
							<LineInput value={manualModel} focused placeholder="id del modelo" accent={accent} />
							<Hint text="Enter: finalizar · Esc: atrás" />
						</Box>
					)}
				</Box>
			)}
		</Frame>
	)
}

/** C35.11: número exacto de tokens. Lo usan el asistente y /settings. */
export const ContextField: React.FC<{ accent: string; onSave: (tokens: number) => void; onBack: () => void }> = ({
	accent,
	onSave,
	onBack,
}) => {
	const [text, setText] = useState(String(customContextWindow()))
	const [invalid, setInvalid] = useState(false)
	useInput((input, key) => {
		if (key.escape) return onBack()
		if (key.return) {
			const n = parseContextWindow(text)
			return n ? onSave(n) : setInvalid(true)
		}
		const next = editLine(text, input.replace(key.ctrl ? /$^/ : /[^\d]/g, ""), key, 9)
		if (next === undefined) return
		setText(next)
		setInvalid(false)
	})
	return (
		<Box flexDirection="column">
			<Text>{bold(accent, "Ventana de contexto total (tokens)")}</Text>
			<LineInput value={text} focused placeholder="ej. 262144" accent={accent} />
			{invalid ? (
				<Text color={PALETTE.coral}>✗ Escribe un número de tokens, desde 1024.</Text>
			) : (
				<Hint text="La que admite tu modelo o servidor. Si es mayor que la real, fallarán las tareas largas." />
			)}
			<Hint text="Enter: guardar · Ctrl+U: vaciar · Esc: atrás" />
		</Box>
	)
}

/** Lista con ventana de 8 filas alrededor del cursor. */
const ModelList: React.FC<{ items: string[]; cursor: number; accent: string }> = ({ items, cursor, accent }) => {
	const WINDOW = 8
	if (items.length === 0) return <Text>{dim("  (sin coincidencias)")}</Text>
	const start = Math.max(0, Math.min(cursor - Math.floor(WINDOW / 2), items.length - WINDOW))
	const shown = items.slice(start, start + WINDOW)
	return (
		<Box flexDirection="column">
			{start > 0 && <Text>{dim(`  ↑ ${start} más`)}</Text>}
			{shown.map((m, i) => (
				<Text key={m} wrap="truncate-end">
					{start + i === cursor ? paint(accent, `❯ ${m}`) : `  ${m}`}
				</Text>
			))}
			{start + WINDOW < items.length && <Text>{dim(`  ↓ ${items.length - start - WINDOW} más`)}</Text>}
		</Box>
	)
}

/** Valores iniciales de los campos: lo ya configurado o los defaults. */
function seedValues(def: ProviderDef, api?: ProviderSettings): Record<string, string> {
	const out: Record<string, string> = {}
	for (const f of def.fields) {
		const prev = api?.apiProvider === def.id ? ((api as any)[f.key] as string | undefined) : undefined
		out[f.key] = prev ?? f.default ?? ""
	}
	return out
}
