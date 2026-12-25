import React, { useState, useEffect, useCallback } from "react"
// C23.07 (2026-10-30): Gauge verificado en lucide-react 1.24.0 (dist/esm/icons/gauge.js).
import { Gauge } from "lucide-react"

import type { PrefillProgress } from "@ren-code/types"

import { cn } from "@src/lib/utils"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { StandardTooltip } from "@src/components/ui"

interface PrefillStatusChipProps {
	className?: string
}

/**
 * C23.08 (2026-10-30): PrefillStatusChip — compacto barra fija
 *
 * Chip en la barra inferior del chat (única fila, sección métricas LLM).
 * - Barra de ancho fijo (w-10 = 40px) que se llena según el %.
 * - Reposo: ícone + barra vacía, opacidad reducida.
 * - Prefill activo: barra se llena + texto "NN%".
 *
 * Modelo state-driven: muestra el último mensaje recibido, sin memoria.
 *
 * Consume el mensaje `prefillProgress` que emite el extension host
 * (PrefillProgressMonitor → postMessageToWebview).
 */
export const PrefillStatusChip: React.FC<PrefillStatusChipProps> = ({ className }) => {
	const { t } = useAppTranslation()
	const [prefill, setPrefill] = useState<PrefillProgress | null>(null)

	const handleMessage = useCallback((event: MessageEvent) => {
		const message = event.data
		if (message && message.type === "prefillProgress" && message.prefillProgress) {
			const p = message.prefillProgress
			if (p.active && p.progress > 0) {
				setPrefill(p)
			} else {
				setPrefill(null)
			}
		}
	}, [])

	useEffect(() => {
		window.addEventListener("message", handleMessage)
		return () => window.removeEventListener("message", handleMessage)
	}, [handleMessage])

	const active = prefill !== null
	const percent = prefill?.percent ?? 0
	const tps = prefill?.tokensPerSecond
	const tokens = prefill?.tokens

	const tooltipText = active
		? tokens !== undefined && tps !== undefined
			? t("chat:prefill.tooltip", { percent, tokens, tps })
			: t("chat:prefill.tooltipPercentOnly", { percent })
		: t("chat:prefill.idle")

	// C23.08: chip compacto — [Gauge] [barra fija w-10] [NN%]
	return (
		<StandardTooltip content={tooltipText}>
			<span
				aria-label={tooltipText}
				className={cn(
					"inline-flex items-center gap-1.5 h-5 px-2 rounded-md",
					"text-[11px] leading-none tabular-nums",
					"bg-[var(--rencode-surface-chip-bg)]",
					"transition-opacity duration-300",
					active ? "text-vscode-foreground opacity-100" : "text-vscode-foreground opacity-45",
					className,
				)}>
				<Gauge className="size-3 shrink-0" />
				{/* Barra fija: 40px de ancho */}
				<span className="w-10 h-1.5 rounded-full bg-[var(--rencode-surface-border)] overflow-hidden shrink-0">
					<span
						className="block h-full rounded-full bg-[var(--rencode-chatrow-accent)] transition-[width] duration-300"
						style={{ width: active ? `${percent}%` : "0%" }}
					/>
				</span>
				<span className={cn("shrink-0 select-none", !active && "opacity-0")}>{percent}%</span>
			</span>
		</StandardTooltip>
	)
}
