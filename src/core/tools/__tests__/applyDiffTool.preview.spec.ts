import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"

import { MultiSearchReplaceDiffStrategy } from "../../diff/strategies/multi-search-replace"
import { ApplyDiffTool } from "../ApplyDiffTool"

vi.mock("vscode", () => ({ window: {}, workspace: {}, env: {} }))

const original = "# Title\n\none\ntwo\nend\n"
const diff = ["<<<<<<< SEARCH", ":start_line:3", "-------", "one", "=======", "ONE", "extra", ">>>>>>> REPLACE", ""].join("\n")
const edited = original.replace("one", "ONE\nextra")

describe("apply_diff preview while streaming", () => {
	let cwd: string
	let file: string
	let calls: string[]
	let previews: string[]

	beforeEach(async () => {
		cwd = await fs.mkdtemp(path.join(os.tmpdir(), "apply-diff-"))
		file = path.join(cwd, "a.md")
		await fs.writeFile(file, original)
		calls = []
		previews = []
	})
	afterEach(() => fs.rm(cwd, { recursive: true, force: true }))

	function createTask(options: { experiments?: Record<string, boolean>; allowed?: boolean; openFails?: boolean } = {}) {
		let open: string | undefined
		const diffViewProvider: any = {
			hasPreview: (p: string) => open === p,
			open: vi.fn(async (p: string) => {
				calls.push("open")
				if (options.openFails) throw new Error("timeout")
				open = p
				diffViewProvider.originalContent = await fs.readFile(path.join(cwd, p), "utf-8")
			}),
			updatePreview: vi.fn(async (content: string) => void previews.push(content)),
			update: vi.fn(async (content: string) => void calls.push(`final:${content}`)),
			revertChanges: vi.fn(async () => void (calls.push("revert"), (open = undefined))),
			saveChanges: vi.fn(async () => void calls.push("save")),
			scrollToFirstDiff: vi.fn(),
			pushToolWriteResult: vi.fn(async () => "saved"),
			reset: vi.fn(async () => void (open = undefined)),
		}
		return {
			cwd,
			api: { getModel: () => ({ id: "local-model" }) },
			diffStrategy: new MultiSearchReplaceDiffStrategy(),
			diffViewProvider,
			providerRef: { deref: () => ({ getState: async () => ({ experiments: options.experiments ?? {} }) }) },
			rooIgnoreController: { validateAccess: () => options.allowed ?? true },
			fileContextTracker: { trackFileContext: vi.fn() },
			consecutiveMistakeCountForApplyDiff: new Map(),
			ask: vi.fn().mockRejectedValue(new Error("partial")),
			say: vi.fn(),
			recordToolError: vi.fn(),
			processQueuedMessages: vi.fn(),
		} as any
	}

	async function stream(tool: ApplyDiffTool, task: any, text = diff, id = "1") {
		for (let i = 1; i <= text.length; i += 3) {
			await tool
				.handlePartial(task, { type: "tool_use", id, name: "apply_diff", partial: true, params: { path: "a.md", diff: text.slice(0, i) } } as any)
				.catch(() => {})
			;(tool as any).previews.get(task) && ((tool as any).previews.get(task).notBefore = 0)
		}
	}
	const finish = async (tool: ApplyDiffTool, task: any, approve = true, text = diff) => {
		const pushToolResult = vi.fn()
		await tool.execute({ path: "a.md", diff: text }, task, {
			askApproval: vi.fn().mockResolvedValue(approve),
			handleError: vi.fn(async (_a, e) => { throw e }),
			pushToolResult,
		} as any)
		return pushToolResult
	}

	it("opens the view once, streams the lines and reuses it for the approval", async () => {
		const tool = new ApplyDiffTool()
		const task = createTask()
		await stream(tool, task)
		expect(previews[0]).toBe(original.replace("one", "ONE"))
		expect(previews.at(-1)).toBe(edited)
		await finish(tool, task)
		expect(calls).toEqual(["open", `final:${edited}`, "save"])
		expect(await fs.readFile(file, "utf-8")).toBe(original)
	})

	it("applies the diff to the original even if auto save wrote the preview to disk", async () => {
		const tool = new ApplyDiffTool()
		const task = createTask()
		await stream(tool, task)
		await fs.writeFile(file, previews[0])
		await finish(tool, task)
		expect(calls).toContain(`final:${edited}`)
	})

	it("restores the file when it is rejected or the final diff fails", async () => {
		const tool = new ApplyDiffTool()
		const rejected = createTask()
		await stream(tool, rejected)
		await finish(tool, rejected, false)
		expect(calls).toEqual(["open", `final:${edited}`, "revert"])

		calls = []
		const broken = createTask()
		await stream(tool, broken)
		const result = await finish(tool, broken, true, diff.replace("=======\n", ""  ) + "\n>>>>>>> REPLACE")
		expect(calls).toEqual(["open", "revert"])
		expect(result).toHaveBeenCalledTimes(1)
	})

	it("does not open the view when it must not", async () => {
		const tool = new ApplyDiffTool()
		await stream(tool, createTask({ experiments: { preventFocusDisruption: true } }))
		await stream(tool, createTask({ allowed: false }))
		await stream(tool, createTask(), diff.replace("one", "something that is not in the file"))
		await fs.rm(file)
		await stream(tool, createTask())
		expect(calls).toEqual([])
	})

	it("tries to open only once per call and leaves the edit to execute()", async () => {
		const tool = new ApplyDiffTool()
		await stream(tool, createTask({ openFails: true }))
		expect(calls).toEqual(["open"])
	})
})
