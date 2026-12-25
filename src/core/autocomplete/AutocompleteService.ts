import * as vscode from "vscode"

import { buildCompletionPrompt, sanitizeCompletion } from "./buildCompletionPrompt"
import {
	AUTOCOMPLETE_DEBOUNCE_MS,
	DEFAULT_BASE_URL,
	resolveAutocompleteConfig,
	type ResolvedAutocompleteConfig,
} from "./config"
import { generateCompletion } from "./AutocompleteEngine"
import { extractContext, type AutocompleteContext } from "./extractContext"

export type AutocompleteStatus = "inactive" | "active"

export interface RecentUserMessages {
	/** Últimos mensajes de usuario de la tarea activa (orden cronológico). */
	messages: string[]
}

/**
 * C7.01 (2026-08-16): Autocompletado — servicio (MVP).
 *
 * **Primer segundo consumidor de LLM** del proyecto, desacoplado de `Task`.
 * Vive en el editor (API `InlineCompletionItemProvider`), no en el webview.
 *
 * Configuración: `AutocompleteSettings` persistida en "Guardar" (Configuración
 * → Autocompletado). `extension.ts` la aplica al activarse y al cambiar.
 *
 * Diseño:
 *  - **Debounce** (350 ms) por keystroke: la promesa se resuelve tras la pausa.
 *  - **Sequence guard** anti-flicker: cada keystroke incrementa `requestId`.
 *  - **AbortController**: cada keystroke aborta la petición en vuelo.
 *  - Aceptación `Tab` / descarte `Escape` nativos de la API: cero código.
 */
export class AutocompleteService implements vscode.InlineCompletionItemProvider {
	private readonly log: vscode.OutputChannel
	private readonly getRecentUserMessages: () => RecentUserMessages | undefined
	/** ID monótono del último keystroke (sequence guard anti-flicker). */
	private requestId = 0
	/** AbortController de la petición en vuelo (para cancelarla en el siguiente keystroke). */
	private currentAbort: AbortController | undefined
	/** Configuración resuelta actual (siempre completa tras setSettings). */
	private config: ResolvedAutocompleteConfig = resolveAutocompleteConfig(undefined)
	/** Métricas (F3: status bar / logs). */
	private suggestionsShown = 0
	private totalLatencyMs = 0

	constructor(
		outputChannel: vscode.OutputChannel,
		/**
		 * Proveedor (lazy) de los últimos mensajes de usuario de la tarea activa.
		 * Solo se consulta si `includeRecentMessages` está activo (F2).
		 */
		getRecentUserMessages: () => RecentUserMessages | undefined,
	) {
		this.log = outputChannel
		this.getRecentUserMessages = getRecentUserMessages
		this.log.appendLine(`[Autocomplete] Inicializado (C7.01). Modelo: ${this.config.modelId} @ ${this.config.baseUrl}`)
	}

	/** Aplica la configuración persistida (llamado por extension.ts al activar y al cambiar). */
	public setSettings(saved: Record<string, unknown> | undefined): void {
		const previous = this.config
		this.config = resolveAutocompleteConfig(saved)

		if (
			previous.enabled !== this.config.enabled ||
			previous.baseUrl !== this.config.baseUrl ||
			previous.modelId !== this.config.modelId
		) {
			this.currentAbort?.abort()
			this.log.appendLine(
				`[Autocomplete] Configuración actualizada → enabled=${this.config.enabled}, ${this.config.modelId} @ ${this.config.baseUrl}`,
			)
		}
	}

	public getStatus(): AutocompleteStatus {
		return this.config.enabled ? "active" : "inactive"
	}

	public getResolvedConfig(): ResolvedAutocompleteConfig {
		return this.config
	}

	public provideInlineCompletionItems(
		document: vscode.TextDocument,
		position: vscode.Position,
		_context: vscode.InlineCompletionContext,
		token: vscode.CancellationToken,
	): vscode.ProviderResult<vscode.InlineCompletionItem[]> {
		// Desactivado → sin coste, sin requests.
		if (!this.config.enabled) {
			return []
		}

		// Nuevo cursor → invalidar (abort) la petición en vuelo.
		this.requestId += 1
		const myRequestId = this.requestId
		this.currentAbort?.abort()

		// Contexto FIM del editor activo (null si la línea está vacía o el doc es enorme).
		const context = extractContext(document, position)
		if (!context) {
			return []
		}

		// Debounce: la promesa se resuelve tras la pausa del usuario.
		return new Promise<vscode.InlineCompletionItem[]>((resolve) => {
			let settled = false
			const finish = (items: vscode.InlineCompletionItem[]) => {
				if (settled) {
					return
				}
				settled = true
				resolve(items)
			}

			const timer = setTimeout(async () => {
				// Sequence guard: si llegó un keystroke nuevo, este es obsoleto.
				if (myRequestId !== this.requestId) {
					finish([])
					return
				}
				finish(await this.requestCompletion(position, context, token, myRequestId))
			}, AUTOCOMPLETE_DEBOUNCE_MS)

			// Cancelación externa (VS Code) → no esperar la pausa ni responder.
			token.onCancellationRequested(() => {
				clearTimeout(timer)
				finish([])
			})
		})
	}

	private async requestCompletion(
		position: vscode.Position,
		context: AutocompleteContext,
		token: vscode.CancellationToken,
		myRequestId: number,
	): Promise<vscode.InlineCompletionItem[]> {
		const abort = new AbortController()
		this.currentAbort = abort

		const onTokenCancel = token.onCancellationRequested(() => abort.abort())

		try {
			const prompt = buildCompletionPrompt(context, this.buildRecentMessagesBlock())
			const started = Date.now()

			const raw = await generateCompletion({ prompt, signal: abort.signal, config: this.config })

			// Sequence guard: si cambió el cursor mientras esperábamos, descartar.
			if (myRequestId !== this.requestId) {
				return []
			}

			// C7.02: paso prefix/suffix para el anti-eco (recortar lo que ya existe).
			const completion = sanitizeCompletion(raw, context.prefix, context.suffix)
			if (!completion) {
				return []
			}

			this.suggestionsShown += 1
			const elapsed = Date.now() - started
			this.totalLatencyMs += elapsed
			this.log.appendLine(`[Autocomplete] Sugerencia en ${elapsed}ms (${completion.length} chars) en ${context.filePath}`)

			const item = new vscode.InlineCompletionItem(completion, new vscode.Range(position, position))
			return [item]
		} catch (error) {
			// Errores esperados (abort, timeout, servidor local caído) → no romper la UX.
			if (myRequestId === this.requestId && error instanceof Error) {
				this.log.appendLine(`[Autocomplete] Error: ${error.message}`)
			}
			return []
		} finally {
			onTokenCancel.dispose()
		}
	}

	/**
	 * C7.01 F2 (2026-08-16): bloque de "últimos mensajes del usuario" (solo tarea
	 * activa). Devuelve null si el toggle está apagado o no hay mensajes.
	 */
	private buildRecentMessagesBlock(): string | null {
		if (!this.config.includeRecentMessages || this.config.recentMessageCount <= 0) {
			return null
		}

		const recent = this.getRecentUserMessages()
		const messages = (recent?.messages ?? []).slice(-this.config.recentMessageCount)
		if (messages.length === 0) {
			return null
		}

		let block = messages
			.map((message, index) => `${index + 1}. ${message}`)
			.join("\n")

		if (block.length > this.config.recentMessageMaxChars) {
			block = block.slice(0, this.config.recentMessageMaxChars) + "…"
		}

		return [
			"Recent user messages from the active conversation (for context on decisions/preferences):",
			block,
		].join("\n")
	}

	/** Métricas (F3). */
	public getStats(): { shown: number; avgLatencyMs: number } {
		return {
			shown: this.suggestionsShown,
			avgLatencyMs: this.suggestionsShown > 0 ? Math.round(this.totalLatencyMs / this.suggestionsShown) : 0,
		}
	}

	dispose(): void {
		this.currentAbort?.abort()
		this.log.appendLine(`[Autocomplete] Desactivado. Stats: ${JSON.stringify(this.getStats())}`)
	}
}

/** Util para extension.ts: estado legible del autocompletado para el status bar. */
export function describeAutocompleteStatus(
	status: AutocompleteStatus,
	config: ResolvedAutocompleteConfig,
): { short: string; tooltip: string } {
	if (status === "active") {
		return {
			short: "Autocompletado: activo",
			tooltip: `Modelo: ${config.modelId}\n${config.baseUrl}${DEFAULT_BASE_URL === config.baseUrl ? " (Ollama local)" : ""}`,
		}
	}
	return {
		short: "Autocompletado: desactivado",
		tooltip: "Actívalo en Configuración → Autocompletado",
	}
}
