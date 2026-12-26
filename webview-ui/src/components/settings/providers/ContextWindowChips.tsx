/** Common sizes, in tokens: powers of two, plus 192K. */
export const CONTEXT_WINDOW_SIZES = [16_384, 32_768, 65_536, 131_072, 196_608, 262_144, 524_288, 1_048_576]

interface ContextWindowChipsProps {
	value: number | undefined
	onSelect: (tokens: number) => void
}

/** C37.09 (2026-12-25): shortcuts for the context window. Any other size can still be typed. */
export const ContextWindowChips = ({ value, onSelect }: ContextWindowChipsProps) => (
	<div className="flex flex-wrap gap-1.5 my-1.5">
		{CONTEXT_WINDOW_SIZES.map((tokens) => (
			<button
				key={tokens}
				type="button"
				className="rencode-choice-chip"
				aria-pressed={value === tokens}
				title={String(tokens)}
				data-testid={`context-window-${tokens}`}
				onClick={() => onSelect(tokens)}>
				{tokens < 1_048_576 ? `${tokens / 1024}K` : `${tokens / 1_048_576}M`}
			</button>
		))}
	</div>
)
