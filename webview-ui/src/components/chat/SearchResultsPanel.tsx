import { useState } from "react"
import { useTranslation } from "react-i18next"

interface SearchResult {
	title: string
	domain: string
	snippet: string
	engine: string
	url: string
}

interface SearchResultsPanelProps {
	results: SearchResult[]
	totalResults: number
}

const DEFAULT_PREVIEW = 3

// C4.03 (2026-08-12): Visual search results panel (UI only, not sent to model)
export default function SearchResultsPanel({ results, totalResults }: SearchResultsPanelProps) {
	const { t } = useTranslation()
	const [expanded, setExpanded] = useState(false)
	const visible = expanded ? results : results.slice(0, DEFAULT_PREVIEW)
	const hasMore = results.length > DEFAULT_PREVIEW

	return (
		<div className="pl-6 mt-2">
			<div className="text-xs text-vscode-descriptionForeground mb-1">
				{t("chat:searchWeb.resultsFound", { count: totalResults })}
			</div>

			<div className="space-y-2">
				{visible.map((r, i) => (
					<div
						key={i}
						className="rounded p-2 text-sm"
						style={{ background: "var(--vscode-editor-background)" }}
					>
						{/* Title */}
						<div className="font-semibold text-vscode-textLinkForeground truncate">
							{i + 1}. {r.title}
						</div>

						{/* Domain (clickable link) + engine */}
						<div className="flex items-center gap-2 text-xs text-vscode-descriptionForeground mt-0.5">
							<a
								href={r.url}
								className="text-vscode-textLinkForeground hover:underline"
								target="_blank"
								rel="noopener noreferrer"
							>
								{t("chat:searchWeb.source")}: {r.domain}
							</a>
							<span className="opacity-40">•</span>
							<span>{r.engine}</span>
						</div>

						{/* Snippet */}
						<div className="text-xs text-vscode-foreground mt-1 line-clamp-2">
							{r.snippet}
						</div>
					</div>
				))}
			</div>

			{/* Toggle expand/collapse */}
			{hasMore && (
				<button
					onClick={() => setExpanded(!expanded)}
					className="text-xs text-vscode-textLinkForeground hover:underline mt-2 cursor-pointer"
				>
					{expanded
						? `[${t("chat:searchWeb.hide")}]`
						: `[+ ${t("chat:searchWeb.showMore", { count: results.length - DEFAULT_PREVIEW })}]`}
				</button>
			)}
		</div>
	)
}
