// C32.02 (2026-12-23): Reset desde 0 — comportamiento del diálogo.

import { render, screen, fireEvent, act } from "@/utils/test-utils"

import { vscode } from "@/utils/vscode"

import { ResetStateDialog } from "../ResetStateDialog"

vi.mock("@/utils/vscode", () => ({ vscode: { postMessage: vi.fn() } }))
vi.mock("@/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({ t: (key: string) => key }),
}))

const sendInventory = () =>
	act(() => {
		window.dispatchEvent(
			new MessageEvent("message", {
				data: {
					type: "resetInventory",
					payload: {
						entries: [
							{ category: "commands", paths: ["/h/.rencode/commands"], count: 20 },
							{ category: "rules", paths: [], count: 0 },
							{ category: "taskHistory", paths: ["/s/tasks"], count: 0 },
						],
					},
				},
			}),
		)
	})

describe("ResetStateDialog", () => {
	beforeEach(() => vi.mocked(vscode.postMessage).mockClear())

	it("pide el inventario al abrir y deshabilita categorías vacías", () => {
		render(<ResetStateDialog open onOpenChange={() => {}} />)
		expect(vscode.postMessage).toHaveBeenCalledWith({ type: "requestResetInventory" })

		sendInventory()
		const boxes = screen.getAllByRole("checkbox")
		expect(boxes).toHaveLength(3)
		expect(boxes[0]).not.toBeDisabled()
		expect(boxes[1]).toBeDisabled() // sin rutas
		expect(boxes[2]).toBeDisabled() // carpeta existe pero 0 tareas
		expect(boxes.every((b) => b.getAttribute("aria-checked") === "false")).toBe(true)
	})

	it("sin marcar nada envía categorías vacías; el modo de borrado aparece al marcar", () => {
		render(<ResetStateDialog open onOpenChange={() => {}} />)
		sendInventory()
		expect(screen.queryByText("settings:resetDialog.modeQuestion")).toBeNull()

		fireEvent.click(screen.getAllByRole("checkbox")[0])
		expect(screen.getByText("settings:resetDialog.modeQuestion")).toBeInTheDocument()

		fireEvent.click(screen.getByRole("radio", { name: "settings:resetDialog.permanent" }))
		expect(screen.getByText("settings:resetDialog.permanentWarning")).toBeInTheDocument()

		fireEvent.click(screen.getByText("settings:resetDialog.confirm"))
		expect(vscode.postMessage).toHaveBeenLastCalledWith({
			type: "resetState",
			payload: { categories: ["commands"], useTrash: false },
		})
	})
})
