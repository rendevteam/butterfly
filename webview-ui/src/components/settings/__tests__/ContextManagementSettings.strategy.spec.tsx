import { render, screen } from "@/utils/test-utils"

import { ContextManagementSettings } from "../ContextManagementSettings"

vi.mock("@/i18n/TranslationContext", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("../SearchableSetting", () => ({ SearchableSetting: ({ children }: any) => <div>{children}</div> }))
vi.mock("@/components/ui", () => {
	const Box = ({ children }: any) => <div>{children}</div>
	return {
		Input: () => null,
		Button: Box,
		StandardTooltip: Box,
		Select: Box,
		SelectContent: Box,
		SelectItem: Box,
		SelectTrigger: Box,
		SelectValue: () => null,
		Slider: ({ value, "data-testid": id }: any) => <i data-testid={id}>{value[0]}</i>,
	}
})

const setup = (props = {}) =>
	render(
		<ContextManagementSettings
			autoCondenseContext={true}
			autoCondenseContextPercent={75}
			listApiConfigMeta={[]}
			maxOpenTabsContext={0}
			maxWorkspaceFiles={0}
			writeDelayMs={0}
			customSupportPrompts={{}}
			setCustomSupportPrompts={vi.fn()}
			setCachedStateField={vi.fn()}
			{...props}
		/>,
	)

describe("context strategy", () => {
	it("condenses by default, without showing the truncation options", () => {
		setup()
		expect(screen.getByText("settings:contextManagement.strategy.condense.description")).toBeInTheDocument()
		expect(screen.queryByTestId("truncate-keep-slider")).toBeNull()
	})

	it("is smart by default when truncating, without asking for a percentage", () => {
		setup({ contextStrategy: "truncate" })
		expect(screen.queryByTestId("truncate-keep-slider")).toBeNull()
		expect(screen.getByText("settings:contextManagement.truncateKeep.smart.description")).toBeInTheDocument()
	})

	it("shows how much is kept when truncating", () => {
		setup({ contextStrategy: "truncate", truncateKeepMode: "fixed", truncateKeepPercent: 30 })
		expect(screen.getByTestId("truncate-keep-slider").textContent).toBe("30")
		expect(screen.getByText("settings:contextManagement.autoTruncate")).toBeInTheDocument()
	})
})
