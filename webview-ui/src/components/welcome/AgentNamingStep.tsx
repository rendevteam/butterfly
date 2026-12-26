import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Sparkles } from "lucide-react"

import { DEFAULT_AGENT_NAME, AGENT_BORDER_COLORS, type AgentBorderColor } from "@ren-code/types"
import { AGENT_ICON_PALETTE, AgentIcon, type AgentIconName } from "../chat/AgentIcon"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Button, Input } from "@src/components/ui"
import { applyAccentColor } from "@src/utils/accentColor"
import { AnimatedEllipsis } from "@src/components/chat/AnimatedEllipsis"

/**
 * C9.01 (2026-08-18): Agent naming — onboarding step.
 * C19.02 (2026-10-26): Migrated from emoji palette to Lucide icon palette.
 *
 * Lets the user give their assistant a display name and a representative
 * Lucide icon. Both are optional: empty/invalid values fall back to the
 * defaults ("Ren" / "bot").
 */

/** C9.03b (2026-08-19) + C19.02 (2026-10-26): Swatches for the expanded palette. */
const COLOR_SWATCHES: Record<AgentBorderColor, string> = {
	navy: "#203285",
	mint: "#06c79c",
	cyan: "#0e9894",
	coral: "#e8457c",
	amber: "#b45309",
	neutral: "#6b7280",
	steel: "#4a6fa5",
	plum: "#7c3aed",
	slate: "#475569",
}

export interface AgentNamingStepProps {
	initialName?: string | null
	initialIcon?: string | null
	initialColor?: string | null
	onBack: () => void
	/** Called with the chosen identity. Empty/undefined fields mean "use defaults". */
	onContinue: (identity: { agentName?: string; agentIcon?: string; agentColor?: AgentBorderColor }) => void
}

export const AgentNamingStep = ({ initialName, initialIcon, initialColor, onBack, onContinue }: AgentNamingStepProps) => {
	const { t } = useAppTranslation()

	const [name, setName] = useState<string>(initialName ?? "")
	const [icon, setIcon] = useState<AgentIconName | "">((initialIcon as AgentIconName) ?? "")
	const [showPreview, setShowPreview] = useState(false)
	// C9.03 (2026-08-19): Color del hilo conductor
	const [color, setColor] = useState<AgentBorderColor>((initialColor as AgentBorderColor) ?? "navy")

	// C37.05 (2026-12-25): the interface shows the chosen color at once. It is only saved on
	// "continue": leaving the step in any other way brings back the saved one.
	const savedColor = useRef(initialColor)
	savedColor.current = initialColor
	const isConfirmed = useRef(false)
	useEffect(() => applyAccentColor(color), [color])
	useEffect(
		() => () => {
			if (!isConfirmed.current) applyAccentColor(savedColor.current)
		},
		[],
	)

	const effectiveName = useMemo(() => name.trim() || DEFAULT_AGENT_NAME, [name])
	const effectiveIcon = icon || "bot"

	const handleContinue = () => {
		isConfirmed.current = true
		onContinue({
			agentName: name.trim() || undefined,
			agentIcon: effectiveIcon === "bot" ? undefined : effectiveIcon,
			// The default color is only sent when it replaces another one already saved.
			agentColor: color === (initialColor ?? "navy") ? undefined : color,
		})
	}

	const handleSkip = () => {
		onContinue({})
	}

	const preview = (key: string) => t(key, { agentName: effectiveName })

	return (
		<div className="flex flex-col gap-5">
			<div className="flex items-center gap-2">
				<Sparkles className="size-8 text-[var(--rencode-chatrow-accent)]" strokeWidth={1.5} />
				<h2 className="mt-0 mb-0 text-xl">{t("welcome:agentNaming.heading")}</h2>
			</div>

			<p className="text-base text-vscode-foreground leading-normal">
				{t("welcome:agentNaming.description")}
			</p>

			{/* Name */}
			<div className="flex flex-col gap-1.5">
				<label className="text-sm font-semibold">{t("welcome:agentNaming.nameLabel")}</label>
				<Input
					data-testid="agent-naming-name"
					value={name}
					placeholder={t("welcome:agentNaming.namePlaceholder")}
					maxLength={24}
					onChange={(e) => setName(e.target.value)}
				/>
				<p className="text-xs text-vscode-descriptionForeground m-0">{t("welcome:agentNaming.nameHint")}</p>
			</div>

			{/* C19.02: Icon (was Emoji) */}
			<div className="flex flex-col gap-1.5">
				<label className="text-sm font-semibold">{t("welcome:agentNaming.iconLabel")}</label>
				<p className="text-xs text-vscode-descriptionForeground m-0">{t("welcome:agentNaming.iconHint")}</p>

				<div className="flex flex-wrap gap-1.5 my-1">
					{AGENT_ICON_PALETTE.map((iconName) => (
						<button
							key={iconName}
							type="button"
							data-testid={`agent-naming-icon-${iconName}`}
							onClick={() => setIcon(iconName)}
							className={`cursor-pointer rounded-md p-2 transition-colors border ${
								icon === iconName
									? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
									: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
							}`}>
							<AgentIcon name={iconName} className="size-5" />
						</button>
					))}
				</div>

				<button
					type="button"
					data-testid="agent-naming-skip"
					onClick={handleSkip}
					className="cursor-pointer self-start bg-transparent border-none p-0 text-sm text-vscode-descriptionForeground hover:underline mt-0.5">
					{t("welcome:agentNaming.skip")}
				</button>
			</div>

			{/* C9.03 (2026-08-19): Color del hilo conductor */}
			<div className="flex flex-col gap-1.5">
				<label className="text-sm font-semibold">{t("welcome:agentNaming.colorLabel")}</label>
				<p className="text-xs text-vscode-descriptionForeground m-0">{t("welcome:agentNaming.colorHint")}</p>
				<div className="flex flex-wrap gap-2 my-1">
					{AGENT_BORDER_COLORS.map((c) => (
						<button
							key={c}
							type="button"
							data-testid={`agent-naming-color-${c}`}
							onClick={() => setColor(c)}
							className={`cursor-pointer flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors border ${
								color === c
									? "border-[var(--rencode-chatrow-accent)] bg-[var(--vscode-button-background)]/20"
									: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
							}`}>
							<span
								className="inline-block size-3 rounded-full border border-[var(--vscode-panel-border)]"
								style={{ backgroundColor: COLOR_SWATCHES[c] }}
							/>
							<span>{t(`welcome:agentNaming.color_${c}`)}</span>
						</button>
					))}
				</div>
			</div>

			{/* Preview */}
			<div className="flex flex-col gap-2">
				<div className="flex items-center justify-between">
					<label className="text-sm font-semibold">{t("welcome:agentNaming.previewLabel")}</label>
					<button
						type="button"
						data-testid="agent-naming-preview-toggle"
						onClick={() => setShowPreview((v) => !v)}
						className="cursor-pointer bg-transparent border-none p-0 text-xs text-[var(--rencode-chatrow-accent)] hover:underline">
						{t("welcome:agentNaming.previewToggle")}
					</button>
				</div>

				{showPreview && (
					<div className="flex flex-col gap-2 rounded-lg border border-[var(--vscode-panel-border)] bg-[var(--vscode-textCodeBlock-background)] p-3">
						<div className="flex items-center gap-2">
							<AgentIcon name={effectiveIcon} className="size-4" style={{ color: COLOR_SWATCHES[color] }} aria-hidden />
							<span className="font-bold">{effectiveName}</span>
						</div>
						<p className="text-sm m-0 text-vscode-foreground">
							<AnimatedEllipsis text={preview("chat:fileOperations.wantsToRead")} />
						</p>
						<p className="text-sm m-0 text-vscode-foreground">
							<AnimatedEllipsis text={preview("chat:fileOperations.wantsToEdit")} />
						</p>
					</div>
				)}
			</div>

			{/* Navigation */}
			<div className="flex gap-2 pt-1">
				<Button onClick={onBack} variant="secondary" data-testid="agent-naming-back">
					<ArrowLeft className="size-4" />
					{t("welcome:providerSignup.goBack")}
				</Button>
				<Button onClick={handleContinue} variant="primary" data-testid="agent-naming-continue">
					{t("welcome:agentNaming.continue")}
				</Button>
			</div>
		</div>
	)
}

export default AgentNamingStep
