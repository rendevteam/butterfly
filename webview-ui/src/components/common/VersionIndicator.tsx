import React from "react"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Package } from "@roo/package"

interface VersionIndicatorProps {
	onClick?: () => void
	className?: string
}

const VersionIndicator: React.FC<VersionIndicatorProps> = ({ onClick, className = "" }) => {
	const { t } = useAppTranslation()

	return (
		<button
			onClick={onClick}
			className={`text-[10px] text-vscode-descriptionForeground rounded-md px-1.5 py-0.5 bg-[var(--rencode-surface-chip-bg)] ${onClick ? "cursor-pointer hover:bg-[var(--rencode-surface-hover)] transition-colors" : "cursor-default"} ${className}`}
			aria-label={t("chat:versionIndicator.ariaLabel", { version: Package.version })}>
			{t("chat:versionIndicator.label", { version: Package.version })}
		</button>
	)
}

export default VersionIndicator
