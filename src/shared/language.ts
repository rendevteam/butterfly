import { type Language, isLanguage } from "@roo-code/types"

/**
 * Language name mapping from ISO codes to full language names.
 */

// Iteration C3.02 (2025-08-08): Reduced to ES + EN only
export const LANGUAGES: Record<Language, string> = {
	es: "Español",
	en: "English",
}

/**
 * Formats a VSCode locale string to ensure the region code is uppercase.
 * For example, transforms "en-us" to "en-US" or "fr-ca" to "fr-CA".
 *
 * @param vscodeLocale - The VSCode locale string to format (e.g., "en-us", "fr-ca")
 * @returns The formatted locale string with uppercase region code
 */

	// Iteration 26 (2025-08-10): Spanish as default language
// Iteration 27 (2025-08-10): formatLanguage fallback to "en" (default for new installs handled by ClineProvider)
export function formatLanguage(vscodeLocale: string): Language {
	if (!vscodeLocale) {
		return "en"
	}

	const formattedLocale = vscodeLocale.replace(/-(\w+)$/, (_, region) => `-${region.toUpperCase()}`)
	return isLanguage(formattedLocale) ? formattedLocale : "en"
}
