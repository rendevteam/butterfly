import React from "react"

import { commandRegexGlobal } from "@roo/context-mentions"

import { Mention } from "./Mention"

interface CommandMentionTextProps {
	text?: string
}

/**
 * C24.01 (2026-10-30): Renderiza texto de usuario segmentando tokens de comando de barra
 * (/comando) como chips sutiles (.rencode-slash-chip) y el resto como prosa (Mention, que
 * además resalta @menciones). Resalta comandos al inicio Y a mitad de texto.
 *
 * Antes de C24.01, solo se aplicaba el chip al mensaje completo si empezaba por "/".
 */
export const CommandMentionText = ({ text }: CommandMentionTextProps) => {
	if (!text) {
		return <>{text}</>
	}

	const matches = Array.from(text.matchAll(commandRegexGlobal))
	if (matches.length === 0) {
		return <Mention text={text} withShadow />
	}

	const nodes: React.ReactNode[] = []
	let cursor = 0

	matches.forEach((m, i) => {
		const fullMatch = m[0]
		const slashOffset = fullMatch.indexOf("/")
		const tokenStart = (m.index ?? 0) + slashOffset
		const tokenEnd = (m.index ?? 0) + fullMatch.length

		if (tokenStart > cursor) {
			nodes.push(<Mention key={`prose-${i}`} text={text.slice(cursor, tokenStart)} withShadow />)
		}

		nodes.push(
			<span key={`cmd-${i}`} className="rencode-slash-chip">
				<Mention text={text.slice(tokenStart, tokenEnd)} withShadow />
			</span>,
		)

		cursor = tokenEnd
	})

	if (cursor < text.length) {
		nodes.push(<Mention key="prose-tail" text={text.slice(cursor)} withShadow />)
	}

	return <>{nodes}</>
}
