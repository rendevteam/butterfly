import { render } from "@/utils/test-utils"

import { UserFeedbackText } from "../UserFeedbackText"

vi.mock("@src/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: () => "Acotación" }) }))

const chip = (container: HTMLElement) => container.querySelector(".rencode-note-chip")

describe("UserFeedbackText", () => {
	it("shows the label of the note as a chip and keeps all the text", () => {
		const { container } = render(<UserFeedbackText text={"Reorganizar\n\nAcotación: Solo 2: a\n\ny b en /opt/proyecto/x.md"} />)
		expect(chip(container)?.textContent).toBe("Acotación")
		expect(container.textContent).toBe("ReorganizarAcotaciónSolo 2: a\n\ny b en /opt/proyecto/x.md")
		expect(container.querySelector(".rencode-path-chip")?.textContent).toBe("/opt/proyecto/x.md")
	})

	it.each(["Solo texto", "Acotación: al inicio", "Texto con Acotación: en la misma línea", ""])("leaves %j as it is", (text) => {
		const { container } = render(<UserFeedbackText text={text} />)
		expect(chip(container)).toBeNull()
		expect(container.textContent).toBe(text)
	})
})
