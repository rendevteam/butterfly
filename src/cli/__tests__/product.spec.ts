// C34.01 (2026-12-23): producción y beta no comparten carpeta del CLI.

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { resolveStorageDir } from "../product"

describe("carpeta del CLI", () => {
	let home: string
	const put = (file: string, text = "x") => {
		fs.mkdirSync(path.dirname(path.join(home, file)), { recursive: true })
		fs.writeFileSync(path.join(home, file), text, { mode: 0o600 })
	}
	const has = (file: string) => fs.existsSync(path.join(home, file))

	beforeEach(() => (home = fs.mkdtempSync(path.join(os.tmpdir(), "cli-home-"))))
	afterEach(() => fs.rmSync(home, { recursive: true, force: true }))

	it("producción usa ~/.rencli y la beta ~/.rencli-beta", () => {
		expect(resolveStorageDir("rencode", home)).toBe(path.join(home, ".rencli"))
		expect(resolveStorageDir("rencode-beta", home)).toBe(path.join(home, ".rencli-beta"))
		expect(has(".rencli-beta")).toBe(false)
	})

	it("la beta parte una sola vez de una copia, sin las tareas ya importadas", () => {
		put(".rencli/settings.json", "clave")
		put(".rencli/tasks/nueva/ui_messages.json")
		put(".rencli/tasks/vieja/ui_messages.json")
		put(".rencli/tasks/vieja/.importada")
		resolveStorageDir("rencode-beta", home)
		expect(fs.statSync(path.join(home, ".rencli-beta/settings.json")).mode & 0o077).toBe(0)
		expect(has(".rencli-beta/tasks/nueva/ui_messages.json")).toBe(true)
		expect(has(".rencli-beta/tasks/vieja")).toBe(false)
		expect(has(".rencli/tasks/vieja/ui_messages.json")).toBe(true)
		put(".rencli/settings.json", "otra")
		resolveStorageDir("rencode-beta", home)
		expect(fs.readFileSync(path.join(home, ".rencli-beta/settings.json"), "utf8")).toBe("clave")
		expect(fs.readdirSync(home).sort()).toEqual([".rencli", ".rencli-beta"])
	})
})
