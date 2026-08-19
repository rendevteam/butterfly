import { useMemo, useState } from "react"
import { ArrowLeft, Sparkles } from "lucide-react"

import { DEFAULT_AGENT_EMOJI, DEFAULT_AGENT_NAME, AGENT_BORDER_COLORS, type AgentBorderColor } from "@ren-code/types"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { Button, Input } from "@src/components/ui"

/**
 * C9.01 (2026-08-18): Agent naming — onboarding step.
 *
 * Lets the user give their assistant a display name and a representative
 * emoji. Both are optional: empty/invalid values fall back to the defaults
 * ("Ren" / "🦎"). This is a purely presentational concern — the internal
 * agent identity remains "Ren" (see ciclo9/agent-naming.md).
 *
 * In v1 the emoji is captured (for future iterations) but is NOT injected
 * into the chat status messages (decision D1). Only the name is injected
 * via i18next `defaultVariables` (see TranslationContext.tsx).
 */

/** A small curated palette. Always valid. */
const EMOJI_PALETTE = ["🦎", "🚀", "🤖", "🧠", "🐙", "⚡", "🎯", "🛠️", "🔮", "🐉", "✨", "🌟"]

/**
 * Matches at least one Extended_Pictographic code point (the standard way to
 * detect emoji in JS). We then cap the length so a whole word cannot sneak in.
 */
const EMOJI_REGEX = /\p{Extended_Pictographic}/u

const isValidEmoji = (value: string): boolean => {
	const trimmed = value.trim()
	if (!trimmed) {
		return false
	}
	// Cap at 4 code points to allow ZWJ/flag/Variation-Selector sequences
	// while rejecting normal words.
	if (Array.from(trimmed).length > 4) {
		return false
	}
	return EMOJI_REGEX.test(trimmed)
}

/** C9.03b (2026-08-19): Muestra visual de cada acento (hex light, solo para el swatch). */
const COLOR_SWATCHES: Record<AgentBorderColor, string> = {
	navy: "#203285",
	mint: "#06c79c",
	cyan: "#0e9894",
	coral: "#e8457c",
	amber: "#b45309",
}

export interface AgentNamingStepProps {
	initialName?: string | null
	initialEmoji?: string | null
	initialColor?: string | null
	onBack: () => void
	/** Called with the chosen identity. Empty/undefined fields mean "use defaults". */
	onContinue: (identity: { agentName?: string; agentEmoji?: string; agentColor?: AgentBorderColor }) => void
}

export const AgentNamingStep = ({ initialName, initialEmoji, initialColor, onBack, onContinue }: AgentNamingStepProps) => {
	const { t } = useAppTranslation()

	const [name, setName] = useState<string>(initialName ?? "")
	const [emoji, setEmoji] = useState<string>(initialEmoji ?? "")
	const [customEmoji, setCustomEmoji] = useState<string>(initialEmoji && !EMOJI_PALETTE.includes(initialEmoji) ? initialEmoji : "")
	const [showPreview, setShowPreview] = useState(false)
	// C9.03 (2026-08-19): Color del hilo conductor
	const [color, setColor] = useState<AgentBorderColor>((initialColor as AgentBorderColor) ?? "navy")

	// Resolve the effective values that will be persisted / previewed.
	const effectiveName = useMemo(() => name.trim() || DEFAULT_AGENT_NAME, [name])
	const selectedEmoji = emoji || customEmoji
	const effectiveEmoji = useMemo(
		() => (selectedEmoji && isValidEmoji(selectedEmoji) ? selectedEmoji.trim() : ""),
		[selectedEmoji],
	)
	const customInvalid = customEmoji.trim().length > 0 && !isValidEmoji(customEmoji)

	const handleContinue = () => {
		onContinue({
			agentName: name.trim() || undefined,
			agentEmoji: effectiveEmoji || undefined,
			agentColor: color === "navy" ? undefined : color,
		})
	}

	const handleSkip = () => {
		// Reset local state to defaults and continue.
		onContinue({})
	}

	// The live preview resolves {{agentName}} explicitly so it updates as the
	// user types (independent of the global defaultVariables, which only
	// change once the identity is persisted).
	const preview = (key: string) => t(key, { agentName: effectiveName })

	return (
		<div className="flex flex-col gap-5">
			<div className="flex items-center gap-2">
				<Sparkles className="size-8 text-[var(--rencode-color-ren)]" strokeWidth={1.5} />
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

			{/* Emoji */}
			<div className="flex flex-col gap-1.5">
				<label className="text-sm font-semibold">{t("welcome:agentNaming.emojiLabel")}</label>
				<p className="text-xs text-vscode-descriptionForeground m-0">{t("welcome:agentNaming.emojiHint")}</p>

				<div className="flex flex-wrap gap-1.5 my-1">
					{EMOJI_PALETTE.map((e) => (
						<button
							key={e}
							type="button"
							data-testid={`agent-naming-emoji-${e}`}
							onClick={() => {
								setEmoji(e)
								setCustomEmoji("")
							}}
							className={`cursor-pointer text-xl leading-none rounded-md p-2 transition-colors border ${
								emoji === e && !customEmoji
									? "border-[var(--rencode-color-ren)] bg-[var(--vscode-button-background)]/20"
									: "border-transparent hover:bg-[var(--vscode-button-background)]/20"
							}`}>
							{e}
						</button>
					))}
				</div>

				<Input
					data-testid="agent-naming-emoji-custom"
					value={customEmoji}
					placeholder={t("welcome:agentNaming.emojiCustomPlaceholder")}
					maxLength={4}
					onChange={(e) => {
						setCustomEmoji(e.target.value)
						setEmoji("")
					}}
				/>
				{customInvalid && <p className="text-xs text-[var(--vscode-errorForeground)] m-0">{t("welcome:agentNaming.emojiCustomInvalid")}</p>}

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
									? "border-[var(--rencode-color-ren)] bg-[var(--vscode-button-background)]/20"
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
						className="cursor-pointer bg-transparent border-none p-0 text-xs text-[var(--rencode-color-ren)] hover:underline">
						{t("welcome:agentNaming.previewToggle")}
					</button>
				</div>

				{showPreview && (
					<div className="flex flex-col gap-2 rounded-lg border border-[var(--vscode-panel-border)] bg-[var(--vscode-textCodeBlock-background)] p-3">
						<div className="flex items-center gap-2">
							<span className="rencode-chatrow-icon" aria-hidden>
								<Sparkles strokeWidth={1.5} />
							</span>
							<span className="font-bold">{effectiveName}</span>
							{effectiveEmoji && <span aria-hidden>{effectiveEmoji}</span>}
						</div>
						<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToRead")}</p>
						<p className="text-sm m-0 text-vscode-foreground">{preview("chat:fileOperations.wantsToEdit")}</p>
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
					{t("welcome:agentNaming.continue")} →
				</Button>
			</div>
		</div>
	)
}

export default AgentNamingStep
