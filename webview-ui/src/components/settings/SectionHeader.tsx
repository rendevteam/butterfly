import { HTMLAttributes } from "react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { sectionIcons } from "./sectionIcons"
import type { SectionName } from "./SettingsView"

type SectionHeaderProps = HTMLAttributes<HTMLDivElement> & {
	children: React.ReactNode
	description?: string
	/** Lucide icon rendered before the title (explicit override). */
	icon?: LucideIcon | null
	/** Section id. When provided, resolves the accent icon (sectionIcons) and the
	 *  shared description (settings:sectionDescriptions.<section>) automatically. */
	section?: SectionName
}

/**
 * (2026-10-26): Título de sección homologado al sistema visual del chatRow.
 *
 * Antes usaba `text-[1.25em] font-semibold` (~19px/600), mucho más grande que los
 * títulos del chat (12px/700) y sin elemento de acento — cada pestaña se veía "a solas".
 * Ahora reutiliza los tokens centralizados del chatRow (`--rencode-chatrow-*`), así:
 *   - el ícono de la pestaña (16px) toma el acento del chat (cambia con el color del agente)
 *   - el título usa el mismo tamaño (12px) y peso (700) que "Ren ha dicho", etc.
 *   - la descripción/subtítulo queda debajo, en gris de descripción.
 *
 * Con `section` se resuelven icono + descripción a partir de una única prop, de modo
 * que todas las pestañas se homogenizan de forma uniforme (icono del acento + subtítulo).
 */
export const SectionHeader = ({ description, icon: Icon, section, children, className, ...props }: SectionHeaderProps) => {
	const { t } = useAppTranslation()

	const ResolvedIcon = (Icon ?? (section ? sectionIcons[section] : null)) as LucideIcon | null
	const resolvedDescription = description ?? (section ? t(`settings:sectionDescriptions.${section}`) : undefined)

	return (
		<div
			className={cn(
				"sticky top-0 z-10 text-vscode-sideBar-foreground bg-vscode-sideBar-background px-5 pt-6 pb-4",
				className,
			)}
			{...props}>
			<div className="flex items-center" style={{ gap: "var(--rencode-chatrow-header-gap)" }}>
				{ResolvedIcon && (
					<ResolvedIcon
						aria-hidden
						style={{
							width: "var(--rencode-chatrow-icon-size)",
							height: "var(--rencode-chatrow-icon-size)",
							color: "var(--rencode-chatrow-icon)",
							flexShrink: 0,
						}}
					/>
				)}
				<h3
					className="m-0"
					style={{
						fontSize: "var(--rencode-chatrow-title-size)",
						fontWeight: "var(--rencode-chatrow-title-weight)",
						color: "var(--rencode-chatrow-title)",
					}}>
					{children}
				</h3>
			</div>
			{resolvedDescription && <p className="text-vscode-descriptionForeground text-sm mt-2 mb-0">{resolvedDescription}</p>}
		</div>
	)
}

export default SectionHeader
