/** C37.06: the interface follows the accent chosen by the user. */
const sources = import.meta.glob(["../../**/*.{ts,tsx}", "!../../**/__tests__/**"], {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>

// Read from disk: vitest does not process CSS imports.
const css = await import("fs").then((fs) => fs.readFileSync("src/index.css", "utf8"))

describe("design tokens", () => {
	it("only uses --rencode-* variables that exist (a missing one paints nothing and gives no error)", () => {
		const defined = new Set([...css.matchAll(/(--rencode-[\w-]+)\s*:/g)].map((m) => m[1]))
		const missing: string[] = []
		for (const [file, text] of [...Object.entries(sources), ["index.css", css]]) {
			for (const [, name, fallback] of text.matchAll(/var\((--rencode-[\w-]+)\s*(,)?/g)) {
				if (!fallback && !defined.has(name)) missing.push(`${file}: ${name}`)
			}
		}
		expect(Object.keys(sources).length).toBeGreaterThan(100)
		expect(missing).toEqual([])
	})

	it("maps the main button of VS Code to the one of Butterfly", () => {
		for (const [name, value] of [
			["background", "bg"],
			["foreground", "fg"],
			["hoverBackground", "hover"],
		]) {
			// Without !important, the style attribute that VS Code writes on <html> wins.
			expect(css).toContain(`--vscode-button-${name}: var(--rencode-btn-primary-${value}) !important;`)
		}
	})
})
