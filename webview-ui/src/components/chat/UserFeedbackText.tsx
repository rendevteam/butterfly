import { useAppTranslation } from "@src/i18n/TranslationContext"

import { CommandMentionText } from "./CommandMentionText"

/**
 * C37.02 (2026-12-25): what the user said. When an option was chosen with a note (C37.01), the
 * label of the note is shown as a chip. Only the look changes: the text of the message is the same.
 */
export const UserFeedbackText = ({ text = "" }: { text?: string }) => {
	const { t } = useAppTranslation()
	const label = t("chat:followUpSuggest.note")
	const separator = `\n\n${label}: `
	const index = text.indexOf(separator)

	if (index <= 0) {
		return <CommandMentionText text={text} />
	}

	return (
		<>
			<CommandMentionText text={text.slice(0, index)} />
			<div className="mt-2">
				<span className="rencode-note-chip">{label}</span>
				<CommandMentionText text={text.slice(index + separator.length)} />
			</div>
		</>
	)
}
