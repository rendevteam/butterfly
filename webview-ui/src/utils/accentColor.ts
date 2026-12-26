import { useEffect, useRef } from "react"

import { DEFAULT_CHAT_THREAD_STYLE } from "@ren-code/types"

/**
 * Accent of the interface (icons, thread line and primary buttons). index.css resolves it from
 * [data-border-color] on <html>; without the attribute, the default (navy) applies.
 */
export function applyAccentColor(color: string | null | undefined): void {
	const root = document.documentElement
	if (color && color !== "navy") {
		root.setAttribute("data-border-color", color)
	} else {
		root.removeAttribute("data-border-color")
	}
}

/**
 * C39.05 (2026-12-26): shape of the thread line. index.css resolves it from [data-thread] on
 * <html>; without the attribute, the default (plain) applies.
 */
export function applyThreadStyle(style: string | null | undefined): void {
	const root = document.documentElement
	if (style && style !== DEFAULT_CHAT_THREAD_STYLE) {
		root.setAttribute("data-thread", style)
	} else {
		root.removeAttribute("data-thread")
	}
}

/**
 * C37.11 (2026-12-25): shows a choice that is not saved yet. When the view closes, the saved
 * one comes back.
 */
function useChoicePreview(
	apply: (value: string | null | undefined) => void,
	choice: string | null | undefined,
	savedChoice: string | null | undefined,
): void {
	const saved = useRef(savedChoice)
	saved.current = savedChoice
	useEffect(() => apply(choice), [apply, choice])
	useEffect(() => () => apply(saved.current), [apply])
}

export function useAccentPreview(color: string | null | undefined, savedColor: string | null | undefined): void {
	useChoicePreview(applyAccentColor, color, savedColor)
}

export function useThreadStylePreview(style: string | null | undefined, savedStyle: string | null | undefined): void {
	useChoicePreview(applyThreadStyle, style, savedStyle)
}
