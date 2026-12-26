import { ArrowLeft, ExternalLink, Globe, type LucideIcon } from "lucide-react"

import { Package } from "@roo/package"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Button } from "@src/components/ui"

import { WebLink } from "../chat/WebLink"
import { Tab, TabContent, TabHeader } from "../common/Tab"
import VersionIndicator from "../common/VersionIndicator"
import { ButterflyLogo } from "../welcome/RooHero"

/**
 * C39.08 (2026-12-26): "Acerca de", opened from the info icon of the VS Code panel.
 *
 * Links of interest for the user. To add one: an entry here and its label in `common:about` of
 * both languages. Only https addresses are shown as links (see WebLink).
 */
const LINKS: { icon: LucideIcon; labelKey: string; url: string }[] = [
	{ icon: Globe, labelKey: "common:about.website", url: "https://butterfly.rendev.cl/" },
]

const AboutView = ({ onDone }: { onDone: () => void }) => {
	const { t } = useAppTranslation()

	return (
		<Tab data-testid="about-view">
			<TabHeader>
				<div className="flex items-center gap-2">
					<Button
						variant="ghost"
						className="px-1.5 -ml-2"
						onClick={onDone}
						aria-label={t("common:about.back")}
						data-testid="about-done-button">
						<ArrowLeft />
					</Button>
					<h3 className="text-vscode-foreground m-0">{t("common:about.title")}</h3>
				</div>
			</TabHeader>

			<TabContent>
				<div className="mx-auto flex max-w-[360px] flex-col items-center pt-6">
					<ButterflyLogo size={56} />
					<div className="mt-3 text-base font-semibold text-vscode-foreground">{Package.displayName}</div>
					<VersionIndicator className="mt-1.5" />

					<ul className="m-0 mt-8 flex w-full list-none flex-col gap-2 p-0">
						{LINKS.map(({ icon: Icon, labelKey, url }) => (
							<li key={url}>
								<WebLink
									url={url}
									className="flex items-center gap-3 rounded-lg border border-[var(--vscode-panel-border)] px-3 py-2.5 text-vscode-foreground no-underline transition-colors hover:bg-[var(--rencode-surface-hover)] hover:no-underline focus-visible:no-underline focus-visible:outline-1 focus-visible:outline-vscode-focusBorder">
									<Icon className="size-4 shrink-0 text-[var(--rencode-chatrow-accent)]" aria-hidden />
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="text-sm">{t(labelKey)}</span>
										<span className="truncate text-xs text-vscode-descriptionForeground">
											{url.replace(/^https:\/\/|\/$/g, "")}
										</span>
									</span>
									<ExternalLink className="size-3.5 shrink-0 text-vscode-descriptionForeground" aria-hidden />
								</WebLink>
							</li>
						))}
					</ul>
				</div>
			</TabContent>
		</Tab>
	)
}

export default AboutView
