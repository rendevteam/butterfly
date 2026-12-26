// C39.06: a text that ends in "..." either says that something is in progress, and is drawn with
// <AnimatedEllipsis>, or is listed here as a placeholder or a menu item. A new one fails this test
// until one of the two is done, in either language.
import fs from "fs"
import path from "path"

const SRC = path.resolve(__dirname, "../../..")

/** Placeholders, menu items and texts that are not shown. Their dots do not mean progress. */
const STATIC = [
	/[pP]laceholder/,
	/^settings:placeholders\./,
	/^chat:(typeMessage|typeTask|edit)$/,
	/^settings:labels\.useCustomArn$/,
	/^worktrees:searchBranch$/,
	/^chat:voice\.recording$/,
	/^prompts:exportMode\.exporting$/,
	/^settings:about\.rooHistoryImport\./,
	/^common:ui\.search_placeholder$/,
]

/** Texts kept in a variable that ends up in <AnimatedEllipsis> in the same file. */
const THROUGH_VARIABLE = [
	"chat:contextManagement.condensation.inProgress",
	"chat:contextManagement.truncation.inProgress",
	"chat:fetchUrl.inProgress",
	"chat:indexingStatus.stopping",
	"chat:troubleMessage",
]

const files = (dir: string): string[] =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const file = path.join(dir, entry.name)
		if (entry.isDirectory()) return entry.name === "__tests__" || entry.name === "locales" ? [] : files(file)
		return /\.tsx$/.test(entry.name) ? [file] : []
	})

const progressKeys = (language: string): string[] => {
	const dir = path.join(SRC, "i18n/locales", language)
	const walk = (value: unknown, key: string): string[] =>
		typeof value === "string"
			? /(\.{3}|…)\s*$/.test(value)
				? [key]
				: []
			: Object.entries(value as object).flatMap(([name, child]) =>
					walk(child, key.endsWith(":") ? key + name : `${key}.${name}`),
				)
	return fs
		.readdirSync(dir)
		.filter((file) => file.endsWith(".json"))
		.flatMap((file) => walk(JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8")), `${path.parse(file).name}:`))
		.filter((key) => !STATIC.some((pattern) => pattern.test(key)))
}

describe("texts in progress", () => {
	const sources = files(SRC).map((file) => ({ file, code: fs.readFileSync(file, "utf-8") }))
	const keys = [...new Set([...progressKeys("es"), ...progressKeys("en")])]

	it.each(keys)("%s is drawn with moving dots", (key) => {
		const uses = sources.flatMap(({ file, code }) => {
			const found: { file: string; tag: string | undefined; code: string }[] = []
			for (let at = code.indexOf(`"${key}"`); at >= 0; at = code.indexOf(`"${key}"`, at + 1)) {
				// The JSX tag that contains the text
				const tag = code.slice(0, at).match(/<([A-Za-z][\w.]*)(?=[\s>])[^<]*$/)?.[1]
				found.push({ file: path.relative(SRC, file), tag, code })
			}
			return found
		})

		expect(uses.length).toBeGreaterThan(0)
		for (const use of uses) {
			if (THROUGH_VARIABLE.includes(key)) {
				expect(use.code).toContain("<AnimatedEllipsis")
			} else {
				expect(`${use.file}: ${use.tag}`).toBe(`${use.file}: AnimatedEllipsis`)
			}
		}
	})
})
