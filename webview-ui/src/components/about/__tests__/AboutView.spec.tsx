import fs from "fs"
import path from "path"

import { fireEvent, render, screen } from "@/utils/test-utils"
import es from "@/i18n/locales/es/common.json"
import en from "@/i18n/locales/en/common.json"

import AboutView from "../AboutView"

vi.mock("@src/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("@/context/ExtensionStateContext", () => ({ useExtensionState: () => ({ renderContext: "sidebar" }) }))

const SRC = path.resolve(__dirname, "../../../../../src")
const json = (file: string) => JSON.parse(fs.readFileSync(path.join(SRC, file), "utf-8"))

describe("AboutView", () => {
	it("links to the website of Butterfly", () => {
		render(<AboutView onDone={vi.fn()} />)
		expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
			"https://butterfly.rendev.cl/",
		])
	})

	it("lets VS Code see the click on the link, which is how it opens the browser", () => {
		render(<AboutView onDone={vi.fn()} />)
		let reached = false
		const listener = (event: MouseEvent) => (reached = !event.defaultPrevented)
		document.addEventListener("click", listener)
		fireEvent.click(screen.getByText("common:about.website"))
		document.removeEventListener("click", listener)
		expect(reached).toBe(true)
	})

	it("goes back", () => {
		const onDone = vi.fn()
		render(<AboutView onDone={onDone} />)
		fireEvent.click(screen.getByTestId("about-done-button"))
		expect(onDone).toHaveBeenCalledTimes(1)
	})

	it("has its texts in both languages", () => {
		expect(Object.keys(es.about)).toEqual(Object.keys(en.about))
	})
})

describe("icons of the VS Code panel", () => {
	const { name, contributes } = json("package.json")

	it.each(["view/title", "editor/title"])("%s ends with the info icon, after Settings", (menu) => {
		const commands = contributes.menus[menu].map(({ command }: { command: string }) => command)
		expect(commands.slice(-2)).toEqual([`${name}.settingsButtonClicked`, `${name}.aboutButtonClicked`])
	})

	it("every icon has its command, its drawing and its name in both languages", () => {
		for (const menu of ["view/title", "editor/title"]) {
			for (const { command } of contributes.menus[menu]) {
				const entry = contributes.commands.find((item: { command: string }) => item.command === command)
				expect(entry?.icon).toMatch(/^\$\(.+\)$/)
				for (const file of ["package.nls.json", "package.nls.es.json"]) {
					expect(json(file)[entry.title.replaceAll("%", "")]).toBeTruthy()
				}
			}
		}
	})
})
