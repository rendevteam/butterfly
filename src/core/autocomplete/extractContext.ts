import * as vscode from "vscode"

import {
	AUTOCOMPLETE_MAX_DOC_SIZE,
	AUTOCOMPLETE_MAX_PREFIX_CHARS,
	AUTOCOMPLETE_MAX_SUFFIX_CHARS,
} from "./config"

export interface AutocompleteContext {
	filePath: string
	language: string
	/** Texto desde el inicio del documento hasta el cursor (truncado al final). */
	prefix: string
	/** Texto desde el cursor hasta el final del documento (truncado al inicio). */
	suffix: string
	/** true = el prefix fue truncado; el prompt debe advertirlo al modelo. */
	prefixTruncated: boolean
}

function truncateEnd(text: string, maxChars: number): { value: string; truncated: boolean } {
	if (text.length <= maxChars) {
		return { value: text, truncated: false }
	}
	return { value: text.slice(text.length - maxChars), truncated: true }
}

function truncateStart(text: string, maxChars: number): string {
	if (text.length <= maxChars) {
		return text
	}
	return text.slice(0, maxChars)
}

/**
 * C7.01 F0 (2026-08-16): extrae el contexto FIM (fill-in-middle) del editor activo.
 *
 * Reglas de contexto por defecto (decisión del usuario, C7.01): la ventana
 * activa de VS Code — prefix (antes del cursor) + suffix (después), truncados
 * con tope de caracteres. Los "últimos mensajes de la tarea activa" son F2.
 */
export function extractContext(document: vscode.TextDocument, position: vscode.Position): AutocompleteContext | null {
	const fullText = document.getText()

	// Documentos vacíos o demasiado grandes: sin autocompletado.
	if (fullText.length === 0 || fullText.length > AUTOCOMPLETE_MAX_DOC_SIZE) {
		return null
	}

	const offset = document.offsetAt(position)

	const prefixBefore = fullText.slice(0, offset)
	const suffixAfter = fullText.slice(offset)

	const prefix = truncateEnd(prefixBefore, AUTOCOMPLETE_MAX_PREFIX_CHARS)
	const suffix = truncateStart(suffixAfter, AUTOCOMPLETE_MAX_SUFFIX_CHARS)

	return {
		filePath: document.uri.path,
		language: document.languageId,
		prefix: prefix.value,
		suffix,
		prefixTruncated: prefix.truncated,
	}
}
