// C39.07: logo of the start of the chat, with and without tasks.
import React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { act, render, waitFor } from "@/utils/test-utils"
import { ExtensionStateContextProvider } from "@src/context/ExtensionStateContext"

import ChatView from "../ChatView"

vi.mock("@src/utils/vscode", () => ({ vscode: { postMessage: vi.fn(), getState: vi.fn(), setState: vi.fn() } }))
vi.mock("use-sound", () => ({ default: () => [vi.fn()] }))
vi.mock("../AutoApproveMenu", () => ({ default: () => null }))
vi.mock("../../common/VersionIndicator", () => ({ default: () => null }))
vi.mock("../../history/HistoryPreview", () => ({ default: () => <div data-testid="history" /> }))
vi.mock("../ChatTextArea", () => ({ ChatTextArea: React.forwardRef(() => null), default: () => null }))

const show = async (taskHistory: object[]) => {
	const view = render(
		<ExtensionStateContextProvider>
			<QueryClientProvider client={new QueryClient()}>
				<ChatView isHidden={false} showAnnouncement={false} hideAnnouncement={() => {}} />
			</QueryClientProvider>
		</ExtensionStateContextProvider>,
	)
	act(() => {
		window.dispatchEvent(
			new MessageEvent("message", {
				data: { type: "state", state: { version: "1", clineMessages: [], taskHistory, allowedCommands: [] } },
			}),
		)
	})
	return view
}

describe("chat without an open task", () => {
	it.each([
		["without tasks", []],
		["with recent tasks", [{ id: "1", ts: 1, task: "Tarea", number: 1 }]],
	])("shows the same small, centered logo %s", async (_name, taskHistory) => {
		const { getByTestId, queryByTestId } = await show(taskHistory)
		await waitFor(() => expect(Boolean(queryByTestId("history"))).toBe(taskHistory.length > 0))
		expect(getByTestId("butterfly-logo")).toHaveAttribute("width", "56")
		expect(getByTestId("butterfly-logo").parentElement).toHaveClass("justify-center")
	})
})
