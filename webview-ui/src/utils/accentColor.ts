import { useEffect, useRef } from "react"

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
 * C37.11 (2026-12-25): shows a color that is being chosen and is not saved yet. When the view
 * closes, the saved one comes back.
 */
export function useAccentPreview(color: string | null | undefined, savedColor: string | null | undefined): void {
	const saved = useRef(savedColor)
	saved.current = savedColor
	useEffect(() => applyAccentColor(color), [color])
	useEffect(() => () => applyAccentColor(saved.current), [])
}
