import { DEFAULT_AGENT_NAME } from "@ren-code/types"

import i18next from "./setup"

// C37.03 (2026-12-25): name the user gave to the agent, available as {{agentName}} in every text.
// Read on each call, so it is always the current one (settings, import or reset).
let resolveAgentName: () => string | null | undefined = () => undefined

export function setAgentNameResolver(resolver: () => string | null | undefined): void {
	resolveAgentName = resolver
}

/**
 * Initialize i18next with the specified language
 *
 * @param language The language code to use
 */
export function initializeI18n(language: string): void {
	i18next.changeLanguage(language)
}

/**
 * Get the current language
 *
 * @returns The current language code
 */
export function getCurrentLanguage(): string {
	return i18next.language
}

/**
 * Change the current language
 *
 * @param language The language code to change to
 */
export function changeLanguage(language: string): void {
	i18next.changeLanguage(language)
}

/**
 * Translate a string using i18next
 *
 * @param key The translation key, can use namespace with colon, e.g. "common:welcome"
 * @param options Options for interpolation or pluralization
 * @returns The translated string
 */
export function t(key: string, options?: Record<string, any>): string {
	return i18next.t(key, { agentName: resolveAgentName()?.trim() || DEFAULT_AGENT_NAME, ...options })
}

export default i18next
