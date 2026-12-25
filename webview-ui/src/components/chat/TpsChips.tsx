import React, { useState, useEffect, useCallback } from "react"
// C23.08 (2026-10-30): Zap existe en lucide-react 1.24.0 (verificado en dist/esm/icons).
import { Zap } from "lucide-react"

import { cn } from "@src/lib/utils"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { StandardTooltip } from "@src/components/ui"

interface TpsChipsProps {
	className?: string
}

/**
 * C23.08 (2026-10-30): TpsChips — mini-chip unificado de velocidad
 *
 * Un solo chip compacto en la barra inferior que muestra el TPS de inferencia
 * (el más relevante para el usuario: velocidad de generación). El tooltip
 * expande ambos valores (prefill + inferencia).
 *
 * - Sin valor conocido: muestra "—" con opacidad reducida.
 * - Con valor: muestra "N t/s" (inferencia, redondeado).
 *
 * Consume el mismo mensaje `prefillProgress` (campos `prefillTps` / `inferenceTps`).
 * Un solo listener.
 */
export const TpsChips: React.FC<TpsChipsProps> = ({ className }) => {
	const { t } = useAppTranslation()
	const [prefillTps, setPrefillTps] = useState<number | null>(null)
	const [inferenceTps, setInferenceTps] = useState<number | null>(null)

	const handleMessage = useCallback((event: MessageEvent) => {
		const message = event.data
		if (message && message.type === "prefillProgress" && message.prefillProgress) {
			const p = message.prefillProgress
			if (typeof p.prefillTps === "number") {
				setPrefillTps(p.prefillTps)
			}
			if (typeof p.inferenceTps === "number") {
				setInferenceTps(p.inferenceTps)
			}
		}
	}, [])

	useEffect(() => {
		window.addEventListener("message", handleMessage)
		return () => window.removeEventListener("message", handleMessage)
	}, [handleMessage])

	// Valor principal: inferencia TPS (lo que el usuario "siente" al escribir)
	const displayValue = inferenceTps ?? prefillTps
	const hasValue = displayValue !== null
	const suffix = t("chat:prefill.tpsUnit")

	// Tooltip: ambos valores con sus etiquetas
	const tooltipText = hasValue
		? t("chat:prefill.tpsBothTooltip", {
				prefill: prefillTps !== null ? String(prefillTps) : t("chat:prefill.tpsUnknown"),
				inference: inferenceTps !== null ? String(inferenceTps) : t("chat:prefill.tpsUnknown"),
				unit: suffix.trim(),
			})
		: t("chat:prefill.tpsUnknownTooltip")

	return (
		<StandardTooltip content={tooltipText}>
			<span
				aria-label={tooltipText}
				className={cn(
					"inline-flex items-center gap-1 h-5 px-1.5 rounded-md",
					"text-[11px] leading-none tabular-nums",
					"text-vscode-foreground",
					hasValue ? "opacity-70" : "opacity-40",
					"bg-[var(--rencode-surface-chip-bg)]",
					"transition-opacity duration-300",
					className,
				)}>
				<Zap className="size-3 shrink-0" />
				<span>{hasValue ? `${Math.round(displayValue as number)}${suffix}` : t("chat:prefill.tpsUnknown")}</span>
			</span>
		</StandardTooltip>
	)
}
