import React from "react"

import { commandRegexGlobal, pathRegexGlobal } from "@roo/context-mentions"

import { Mention } from "./Mention"

interface CommandMentionTextProps {
	text?: string
}

/**
 * C24.01 (2026-10-30): Renderiza texto de usuario segmentando tokens de comando de barra
 * (/comando) como chips sutiles (.rencode-slash-chip) y el resto como prosa (Mention, que
 * además resalta @menciones). Resalta comandos al inicio Y a mitad de texto.
 *
 * C26.01 (2026-11-03): ampliado para segmentar también RUTAS absolutas (2+ segmentos,
 * ej. /opt/a/b.md) como chips .rencode-path-chip (tint menta, distinto al de comando).
 * Los dos regex (commandRegexGlobal, pathRegexGlobal) son disjuntos: /cmd = 1 segmento
 * (comando) vs /a/b = 2+ segmentos (ruta), así no hay solapamiento. Se fusionan por
 * posición y se renderizan en orden. El resto sigue siendo prosa.
 *
 * Antes de C24.01, solo se aplicaba el chip al mensaje completo si empezaba por "/".
 */
export const CommandMentionText = ({ text }: CommandMentionTextProps) => {
	if (!text) {
		return <>{text}</>
	}

	// Fusiona comandos y rutas en una lista única ordenada por posición, marcando tipo.
	const tokens: { start: number; end: number; type: "cmd" | "path" }[] = []
	for (const m of text.matchAll(commandRegexGlobal)) {
		const full = m[0]
		const slashOffset = full.indexOf("/")
		tokens.push({ start: (m.index ?? 0) + slashOffset, end: (m.index ?? 0) + full.length, type: "cmd" })
	}
	for (const m of text.matchAll(pathRegexGlobal)) {
		const full = m[0]
		const slashOffset = full.indexOf("/")
		tokens.push({ start: (m.index ?? 0) + slashOffset, end: (m.index ?? 0) + full.length, type: "path" })
	}

	if (tokens.length === 0) {
		return <Mention text={text} withShadow />
	}

	tokens.sort((a, b) => a.start - b.start)

	const nodes: React.ReactNode[] = []
	let cursor = 0

	tokens.forEach((tok, i) => {
		if (tok.start < cursor) return // solapamiento defensivo (no esperado con regex disjuntos)
		if (tok.start > cursor) {
			nodes.push(<Mention key={`prose-${i}`} text={text.slice(cursor, tok.start)} withShadow />)
		}
		nodes.push(
			<span key={`${tok.type}-${i}`} className={tok.type === "cmd" ? "rencode-slash-chip" : "rencode-path-chip"}>
				<Mention text={text.slice(tok.start, tok.end)} withShadow />
			</span>,
		)
		cursor = tok.end
	})

	if (cursor < text.length) {
		nodes.push(<Mention key="prose-tail" text={text.slice(cursor)} withShadow />)
	}

	return <>{nodes}</>
}
