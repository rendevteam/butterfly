// C33.07 (2026-12-23): ninguna línea puede ser más ancha que la terminal. Si lo es,
// la terminal la parte, ink borra de menos y cada fotograma deja una fila repetida.

import { EventEmitter } from "node:events"
import { stripVTControlCharacters } from "node:util"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { pathToFileURL } from "node:url"
import * as esbuild from "esbuild"

// @ts-ignore — módulo .mjs del build, sin tipos
import { inkPlugin } from "../ink-plugin.mjs"
import type { Row } from "../tui/rows"

const cli = path.resolve(__dirname, "..")
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-width-"))
let React: any, render: any, Static: any, TranscriptRow: any

// Se prueba lo mismo que se distribuye: ink empaquetado con el plugin de ancho.
beforeAll(async () => {
	const outfile = path.join(dir, "rows.mjs")
	await esbuild.build({
		stdin: {
			contents: `export { default as React } from "react"; export { render, Static } from "ink"; export { TranscriptRow } from "./tui/transcript-row"`,
			resolveDir: cli,
			loader: "ts",
		},
		bundle: true,
		format: "esm",
		platform: "node",
		outfile,
		logLevel: "silent",
		alias: { vscode: path.join(cli, "vscode-shim.ts"), "react-devtools-core": path.join(cli, "devtools-stub.ts") },
		banner: { js: `import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);` },
		plugins: [inkPlugin],
	})
	;({ React, render, Static, TranscriptRow } = await import(/* @vite-ignore */ pathToFileURL(outfile).href))
}, 30_000)

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

const ctx = { agentName: "Ada", agentEmoji: "🤖", accent: "#2fe0b5" }
const TEXT = Array.from({ length: 40 }, (_, i) => `paso${i} analizo el directorio`).join(" ")

function draw(row: Row, columns: number, isLast: boolean): string[] {
	const stdout = Object.assign(new EventEmitter(), { columns, rows: 36, out: "", write(s: string) { if (s.trim()) this.out = s } })
	const el = isLast ? (
		<TranscriptRow row={row} isLast ctx={ctx} />
	) : (
		// Igual que en app.tsx: las filas asentadas van en <Static>.
		<Static items={[row]} style={{ width: "100%" }}>
			{(r: Row) => <TranscriptRow key={r.key} row={r} isLast={false} ctx={ctx} />}
		</Static>
	)
	const app = render(el, { stdout: stdout as any, debug: true, patchConsole: false })
	app.unmount()
	return stripVTControlCharacters(stdout.out).split("\n")
}

/** Columnas reales: los únicos caracteres anchos de estas filas son los iconos. */
const width = (l: string) => [...l].reduce((n, c) => n + (/\p{Emoji_Presentation}/u.test(c) ? 2 : 1), 0)

describe("ancho de las filas", () => {
	const kinds: Array<Partial<Row>> = [
		{ kind: "reasoning", icon: "💭" },
		{ kind: "assistant", icon: "🤖" },
		{ kind: "completion", icon: "✅" },
		{ kind: "user", icon: "›" },
		// Emoji de 1 unidad UTF-16 y 2 columnas: los que ink medía mal.
		{ kind: "followup", icon: "❓" },
		{ kind: "tool", icon: "✅" },
		{ kind: "tool", icon: "⚡" },
		{ kind: "command", icon: "💻", body: TEXT },
	]
	it.each(kinds)("$kind $icon cabe en cualquier ancho", (k) => {
		for (let columns = 40; columns <= 120; columns++) {
			for (const live of [true, false]) {
				const row = { key: 1, title: TEXT, color: "#64748b", streaming: live, ...k } as unknown as Row
				const lines = draw(row, columns, live).filter((l) => l.trim())
				const max = Math.max(...lines.map(width))
				// …y aprovecha el ancho (no colapsa a una letra por línea).
				expect(max, `${columns} columnas, viva=${live}`).toBeGreaterThan(columns * 0.6)
				expect(max, `${columns} columnas, viva=${live}`).toBeLessThanOrEqual(columns)
			}
		}
	})
})
