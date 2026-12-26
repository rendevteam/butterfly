import * as vscode from "vscode"

import { DiffViewProvider } from "../DiffViewProvider"

vi.mock("vscode", () => {
	class Range {
		start: { line: number; character: number }
		end: { line: number; character: number }
		constructor(a: number, b: number, c: number, d: number) {
			this.start = { line: a, character: b }
			this.end = { line: c, character: d }
		}
	}
	class WorkspaceEdit {
		edits: Array<{ range: Range; text: string }> = []
		replace(_uri: unknown, range: Range, text: string) {
			this.edits.push({ range, text })
		}
	}
	return {
		Range,
		WorkspaceEdit,
		TextEditorRevealType: { InCenterIfOutsideViewport: 2 },
		workspace: { applyEdit: vi.fn() },
		window: { visibleTextEditors: [], createTextEditorDecorationType: vi.fn() },
	}
})

/** Minimal editor whose document really applies the edits. */
function setup(text: string, visible = { start: { line: 0 }, end: { line: 5 } }) {
	const document = { text, uri: { scheme: "file", fsPath: "/w/a.md" }, getText: () => document.text }
	const editor = { document, visibleRanges: [visible], revealRange: vi.fn() }
	const applied: string[] = []
	vi.mocked(vscode.workspace.applyEdit).mockImplementation(async (edit: any) => {
		for (const { range, text } of edit.edits) {
			const lines = document.text.split("\n")
			const offset = (p: { line: number; character: number }) => {
				expect(p.line).toBeLessThan(lines.length)
				return lines.slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character
			}
			document.text = document.text.slice(0, offset(range.start)) + text + document.text.slice(offset(range.end))
			applied.push(text)
		}
		return true
	})
	const provider = new DiffViewProvider("/w", {} as any)
	const activeLine = { setActiveLine: vi.fn(), clear: vi.fn() }
	Object.assign(provider, {
		isEditing: true,
		relPath: "a.md",
		activeDiffEditor: editor,
		activeLineController: activeLine,
		fadedOverlayController: { clear: vi.fn() },
	})
	return { provider, document, editor, applied, activeLine }
}

describe("DiffViewProvider.updatePreview", () => {
	it("replaces only the lines that changed", async () => {
		const { provider, document, applied, activeLine } = setup("a\nb\nc\n")
		await provider.updatePreview("a\nX\nY\nc\n", true)
		expect(document.text).toBe("a\nX\nY\nc\n")
		expect(applied).toEqual(["X\nY\n"])
		expect(activeLine.setActiveLine).toHaveBeenCalledWith(2)
	})

	it("produces the exact content for any pair of versions", async () => {
		let seed = 7
		const random = (n: number) => ((seed = (seed * 48271) % 2147483647) >> 8) % n
		const version = () => Array.from({ length: random(6) }, () => "abc"[random(3)].repeat(random(2) + 1)).join("\n")
		for (let i = 0; i < 2000; i++) {
			const from = version() + (random(2) ? "\n" : "")
			const to = version() + (random(2) ? "\n" : "")
			const { provider, document } = setup(from)
			await provider.updatePreview(to, false)
			expect(document.text).toBe(to)
		}
	})

	it("does not drag the user back when they scrolled away, except for a new block", async () => {
		const { provider, editor } = setup("a\nb\nc\n")
		await provider.updatePreview("a\nX\nc\n", true)
		expect(editor.revealRange).toHaveBeenCalledTimes(1)
		editor.visibleRanges = [{ start: { line: 50 }, end: { line: 60 } }]
		await provider.updatePreview("a\nX\nY\nc\n", false)
		expect(editor.revealRange).toHaveBeenCalledTimes(1)
		await provider.updatePreview("a\nX\nY\nZ\nc\n", true)
		expect(editor.revealRange).toHaveBeenCalledTimes(2)
	})

	it("only reports a preview for its own file", () => {
		const { provider } = setup("a")
		expect(provider.hasPreview("a.md")).toBe(true)
		expect(provider.hasPreview("b.md")).toBe(false)
	})
})
