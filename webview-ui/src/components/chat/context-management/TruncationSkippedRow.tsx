import { Scissors } from "lucide-react"

/** C38.05 (2026-12-25): the user asked to truncate, but it would not free any space. It is not an error. */
export function TruncationSkippedRow({ text }: { text: string }) {
	return (
		<div className="mb-2 flex items-start gap-2 text-sm text-vscode-descriptionForeground">
			<Scissors size={16} className="mt-0.5 shrink-0" />
			<span>{text}</span>
		</div>
	)
}
