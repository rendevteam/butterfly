import { Trans } from "react-i18next"

import { render } from "@/utils/test-utils"

import TranslationProvider, { useAppTranslation } from "../TranslationContext"
import i18next, { loadTranslations } from "../setup"

let state: { language: string; agentName?: string }
vi.mock("@/context/ExtensionStateContext", () => ({ useExtensionState: () => state }))

const Texts = () => {
	const { t } = useAppTranslation()
	return (
		<>
			<p data-testid="t">{t("settings:notifications.sound.description")}</p>
			<p data-testid="trans">
				<Trans i18nKey="settings:checkpoints.enable.description">
					<a href="https://example.com">x</a>
				</Trans>
			</p>
		</>
	)
}

const App = () => (
	<TranslationProvider>
		<Texts />
	</TranslationProvider>
)

describe("name of the agent in the texts", () => {
	beforeAll(() => {
		loadTranslations()
		return i18next.changeLanguage("es").then(() => undefined)
	})

	it("uses the configured name, and changes with it at once", () => {
		state = { language: "es", agentName: "Ada" }
		const { getByTestId, rerender } = render(<App />)
		expect(getByTestId("t").textContent).toContain("Ada reproducirá")
		expect(getByTestId("trans").textContent).toContain("Ada creará automáticamente puntos de control")

		state = { language: "es", agentName: "Luz" }
		rerender(<App />)
		expect(getByTestId("t").textContent).toContain("Luz reproducirá")
		expect(getByTestId("trans").textContent).toContain("Luz creará")

		state = { language: "es", agentName: "  " }
		rerender(<App />)
		expect(getByTestId("t").textContent).toContain("Ren reproducirá")
	})

	it("is never written by hand in a text", () => {
		const files = import.meta.glob(["../locales/**/*.json", "../../../../src/i18n/locales/**/*.json"], { eager: true })
		const found: string[] = []
		const visit = (value: unknown, path: string) => {
			if (typeof value === "string") {
				// The placeholders show the default name on purpose.
				if (/(?<![\p{L}])Ren(?![\p{L}])/u.test(value) && !path.endsWith("namePlaceholder")) found.push(path)
			} else if (value && typeof value === "object") {
				Object.entries(value).forEach(([key, child]) => visit(child, `${path}.${key}`))
			}
		}
		Object.entries(files).forEach(([file, module]) => visit((module as any).default ?? module, file))
		expect(Object.keys(files).length).toBeGreaterThan(20)
		expect(found).toEqual([])
	})
})
