import i18next from "../setup"
import { setAgentNameResolver, t } from "../index"

describe("name of the agent in the texts of the extension", () => {
	beforeAll(() => i18next.addResourceBundle("es", "agentNameTest", { failed: "{{agentName}} intentó usar {{toolName}}" }))
	afterEach(() => setAgentNameResolver(() => undefined))

	it("is read on every call, with a default", () => {
		const text = () => t("agentNameTest:failed", { toolName: "x" })
		expect(text()).toBe("Ren intentó usar x")
		let name: string | undefined = "Ada"
		setAgentNameResolver(() => name)
		expect(text()).toBe("Ada intentó usar x")
		name = "Luz"
		expect(text()).toBe("Luz intentó usar x")
		name = " "
		expect(text()).toBe("Ren intentó usar x")
	})
})
