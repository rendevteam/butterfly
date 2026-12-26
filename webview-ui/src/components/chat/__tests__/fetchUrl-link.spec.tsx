import React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { fireEvent, render } from "@/utils/test-utils"
import { ExtensionStateContextProvider } from "@src/context/ExtensionStateContext"

import { ChatRowContent } from "../ChatRow"
import CompactToolRow from "../CompactToolRow"

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { url?: string }) =>
			key === "chat:fetchUrl.inProgress" ? `Ada está obteniendo «${options?.url}»...` : key,
	}),
	Trans: ({ i18nKey }: { i18nKey: string }) => <>{i18nKey}</>,
	initReactI18next: { type: "3rdParty", init: () => {} },
}))

const message = (url: string): any => ({
	type: "ask",
	ask: "tool",
	ts: 1,
	partial: false,
	text: JSON.stringify({ tool: "fetchUrl", url }),
})

const renderRow = (url: string) =>
	render(
		<ExtensionStateContextProvider>
			<QueryClientProvider client={new QueryClient()}>
				<ChatRowContent
					message={message(url)}
					isExpanded={false}
					isLast={false}
					isActive
					isStreaming={false}
					onToggleExpand={vi.fn()}
					onSuggestionClick={vi.fn()}
					onBatchFileResponse={vi.fn()}
					onFollowUpUnmount={vi.fn()}
					isFollowUpAnswered={false}
				/>
			</QueryClientProvider>
		</ExtensionStateContextProvider>,
	)

describe("fetch_url link", () => {
	const url = "https://example.com/a...b?x=1&y=2"

	it("links the address without changing the text of the row", () => {
		const { container, getByRole } = renderRow(url)
		expect(getByRole("link")).toHaveAttribute("href", url)
		expect(container.textContent).toContain(`Ada está obteniendo «${url}»...`)
	})

	it.each(["javascript:alert(1)", "http://example.com", "command:foo", "https://a b"])("does not link %s", (bad) => {
		const { container, queryByRole } = renderRow(bad)
		expect(queryByRole("link")).toBeNull()
		expect(container.textContent).toContain(bad)
	})

	/** VS Code opens links from a click listener on the document of the webview. */
	function clickReachesDocument(link: HTMLElement) {
		let reached = false
		const listener = (event: MouseEvent) => {
			reached = !event.defaultPrevented && (event.target as Element).closest("a") === link
		}
		document.addEventListener("click", listener)
		fireEvent.click(link)
		document.removeEventListener("click", listener)
		return reached
	}

	it("lets VS Code see the click, in both rows", () => {
		const full = renderRow(url)
		expect(clickReachesDocument(full.getByRole("link"))).toBe(true)
		full.unmount()
		const compact = render(<CompactToolRow message={message(url)} isLast={false} onToggleExpand={vi.fn()} />)
		expect(clickReachesDocument(compact.getByRole("link"))).toBe(true)
	})

	it("links the compact row without expanding it", () => {
		const onToggleExpand = vi.fn()
		const { getByRole, getByTestId } = render(
			<CompactToolRow message={message(url)} isLast={false} onToggleExpand={onToggleExpand} />,
		)
		fireEvent.click(getByRole("link"))
		expect(getByRole("link")).toHaveAttribute("href", url)
		expect(onToggleExpand).not.toHaveBeenCalled()
		fireEvent.click(getByTestId("compact-tool-row"))
		expect(onToggleExpand).toHaveBeenCalledWith(1)
	})
})
