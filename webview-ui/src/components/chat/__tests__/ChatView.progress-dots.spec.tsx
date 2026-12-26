// C39.06: the whole chat, with its real rows and Spanish texts, at every moment of a task.
// Rule: dots on screen always move, and an action that is over does not show them.
import React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ClineMessage } from "@ren-code/types"

import { act, render, waitFor } from "@/utils/test-utils"
import { ExtensionStateContextProvider } from "@src/context/ExtensionStateContext"
import es from "@src/i18n/locales/es/chat.json"

import ChatView from "../ChatView"

vi.mock("@src/utils/vscode", () => ({ vscode: { postMessage: vi.fn(), getState: vi.fn(), setState: vi.fn() } }))
vi.mock("use-sound", () => ({ default: () => [vi.fn()] }))
vi.mock("../AutoApproveMenu", () => ({ default: () => null }))
vi.mock("../../common/VersionIndicator", () => ({ default: () => null }))
vi.mock("../QueuedMessages", () => ({ QueuedMessages: () => null }))
vi.mock("../TaskHeader", () => ({ default: () => null }))
vi.mock("../ChatTextArea", () => ({ ChatTextArea: React.forwardRef(() => null), default: () => null }))
vi.mock("../../common/CodeBlock", () => ({ default: () => null }))
vi.mock("react-virtuoso", () => ({
	Virtuoso: ({ data, itemContent }: { data: ClineMessage[]; itemContent: (i: number, m: ClineMessage) => any }) => (
		<div data-testid="rows">
			{data.map((item, index) => (
				<div key={item.ts}>{itemContent(index, item)}</div>
			))}
		</div>
	),
}))

const translate = (key: string, values: Record<string, unknown> = {}) => {
	const text = key
		.replace(/^chat:/, "")
		.split(".")
		.reduce<any>((node, part) => node?.[part], es)
	return typeof text === "string" ? text.replace(/{{(\w+)}}/g, (_, name) => String(values[name] ?? "Ada")) : key
}
vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: translate, i18n: { language: "es", t: translate } }),
	Trans: ({ i18nKey }: { i18nKey: string }) => <>{translate(i18nKey)}</>,
	initReactI18next: { type: "3rdParty", init: () => {} },
}))

let ts = 1_000
const say = (type: string, text = "", extra = {}) => ({ ts: ++ts, type: "say", say: type, text, ...extra }) as ClineMessage
const ask = (type: string, payload: unknown = "", extra = {}) =>
	({
		ts: ++ts,
		type: "ask",
		ask: type,
		text: typeof payload === "string" ? payload : JSON.stringify(payload),
		...extra,
	}) as ClineMessage
const done = () => say("api_req_started", '{"cost":0}')
const inFlight = () => say("api_req_started", "{}")

const ACTIONS: [string, () => ClineMessage, string][] = [
	["read", () => ask("tool", { tool: "readFile", path: "a.md" }), "Ada está leyendo un archivo"],
	["edit", () => ask("tool", { tool: "appliedDiff", path: "a.md", diff: "" }), "Ada está editando un archivo"],
	["list", () => ask("tool", { tool: "listFilesTopLevel", path: "a" }), "de nivel superior"],
	["list all", () => ask("tool", { tool: "listFilesRecursive", path: "a" }), "de un directorio"],
	["search", () => ask("tool", { tool: "searchWeb", query: "a...b" }), "en la web"],
	["fetch", () => ask("tool", { tool: "fetchUrl", url: "https://a.b" }), "obteniendo el contenido de"],
]

const show = async (messages: ClineMessage[]) => {
	const view = render(
		<ExtensionStateContextProvider>
			<QueryClientProvider client={new QueryClient()}>
				<ChatView isHidden={false} showAnnouncement={false} hideAnnouncement={() => {}} />
			</QueryClientProvider>
		</ExtensionStateContextProvider>,
	)
	const clineMessages = [say("task", "Tarea"), ...messages]
	act(() => {
		window.dispatchEvent(
			new MessageEvent("message", {
				data: {
					type: "state",
					// Without grouping, every action has its own complete row
					state: { version: "1", clineMessages, taskHistory: [], allowedCommands: [], groupByToolCalls: false },
				},
			}),
		)
	})
	await waitFor(() => expect(view.container.querySelector("[data-testid=rows]")?.children.length).toBeGreaterThan(0))
	return view
}

/** Every text that shows dots at the end, and whether they move. */
const endings = (container: HTMLElement) => {
	const still: string[] = []
	const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (/(\.{3}|…)\s*$/.test(node.textContent ?? "")) still.push(node.textContent!)
	}
	const moving = [...container.querySelectorAll(".ren-ellipsis-animated")].map((dots) => dots.parentElement!.textContent)
	return { still, moving }
}

describe("dots of the chat", () => {
	it.each(ACTIONS)("%s: they move while the request with its result is processed", async (_name, action, text) => {
		const { container } = await show([done(), say("context_status", "{}"), action(), inFlight()])
		const { still, moving } = endings(container)
		expect(still).toEqual([])
		expect(moving).toHaveLength(2) // the action and "Procesando solicitud"
		expect(container.textContent).toContain(text)
	})

	it.each(ACTIONS)("%s: they disappear when the model answers", async (_name, action, text) => {
		const { container } = await show([done(), action(), inFlight(), say("text", "Listo")])
		const { still, moving } = endings(container)
		expect(still).toEqual([])
		expect(moving).toEqual(["Procesando solicitud..."])
		expect(container.textContent).toContain(text)
	})

	it.each(ACTIONS)("%s: nothing moves or keeps its dots once the task is over", async (_name, action) => {
		const { container } = await show([
			done(),
			say("reasoning", "Veamos"),
			action(),
			done(),
			say("error", "Ada intentó usar una herramienta. Reintentando..."),
			done(),
			say("completion_result", "Listo"),
			ask("completion_result"),
		])
		expect(endings(container)).toEqual({ still: [], moving: [] })
	})

	it("they move in a retry and in the thoughts that are arriving", async () => {
		const retry = await show([done(), say("error", "Ada intentó usar una herramienta. Reintentando..."), inFlight()])
		expect(endings(retry.container).still).toEqual([])
		expect(endings(retry.container).moving).toHaveLength(2)

		const thinking = await show([inFlight(), say("reasoning", "Veamos", { partial: true })])
		expect(endings(thinking.container).still).toEqual([])
		expect(endings(thinking.container).moving).toContain("Pensando...")
	})
})
