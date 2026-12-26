import React, { createContext, useContext, ReactNode, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { DEFAULT_AGENT_NAME } from "@ren-code/types"
import i18next, { loadTranslations } from "./setup"
import { useExtensionState } from "@/context/ExtensionStateContext"

// Create context for translations
export const TranslationContext = createContext<{
	t: (key: string, options?: Record<string, any>) => string
	i18n: typeof i18next
}>({
	t: (key: string) => key,
	i18n: i18next,
})

// Translation provider component
export const TranslationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
	// Initialize with default configuration
	const { i18n } = useTranslation()
	// Get the extension state directly - it already contains all state properties
	const extensionState = useExtensionState()

	// Load translations once when the component mounts
	useEffect(() => {
		try {
			loadTranslations()
		} catch (error) {
			console.error("Failed to load translations:", error)
		}
	}, [])

	useEffect(() => {
		i18n.changeLanguage(extensionState.language)
	}, [i18n, extensionState.language])

	// C9.01 (2026-08-18): Agent naming — inject the personalized agent name
	// into every translation via i18next `defaultVariables`. This makes `{{agentName}}`
	// resolve globally in the chat strings (es/en chat.json) without having to
	// pass the value at each call site. Falls back to "Ren" when unset.
	// C19.02 (2026-10-26): agentEmoji removed (replaced by agentIcon, rendered in ChatRow).
	// C37.03 (2026-12-25): set while rendering, not in an effect: children translate in this same
	// render, and with an effect they kept showing the previous name until something else changed.
	const agentName = extensionState.agentName?.trim() || DEFAULT_AGENT_NAME
	if (i18n.options?.interpolation?.defaultVariables?.agentName !== agentName) {
		// Defensive: some test mocks provide an i18next instance without `options`.
		if (!i18n.options) {
			;(i18n as unknown as { options: unknown }).options = { interpolation: {} }
		}
		if (!i18n.options.interpolation) {
			i18n.options.interpolation = { escapeValue: false }
		}
		i18n.options.interpolation.defaultVariables = { agentName }
	}

	// Memoize the translation function to prevent unnecessary re-renders
	const translate = useCallback(
		(key: string, options?: Record<string, any>) => {
			return i18n.t(key, options)
		},
		[i18n],
	)

	return (
		<TranslationContext.Provider
			value={{
				t: translate,
				i18n,
			}}>
			{children}
		</TranslationContext.Provider>
	)
}

// Custom hook for easy translations
export const useAppTranslation = () => useContext(TranslationContext)

export default TranslationProvider
