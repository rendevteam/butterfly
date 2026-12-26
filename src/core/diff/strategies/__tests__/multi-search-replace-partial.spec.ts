import { MultiSearchReplaceDiffStrategy } from "../multi-search-replace"

const original = ["# Title", "", "one", "two", "three", "", "\tindented", "end", ""].join("\n")

const block = (start: number, search: string[], replace: string[]) =>
	["<<<<<<< SEARCH", `:start_line:${start}`, "-------", ...search, "=======", ...replace, ">>>>>>> REPLACE"].join("\n")

describe("extra separator before the closing marker", () => {
	const strategy = new MultiSearchReplaceDiffStrategy()
	const stray = (diff: string) => diff.replace(">>>>>>> REPLACE", "=======\n>>>>>>> REPLACE")

	it("applies the edit and tells the model", async () => {
		const diff = `${stray(block(3, ["one"], ["one", "extra"]))}\n${block(8, ["end"], ["END"])}`
		const result = await strategy.applyDiff(original, diff)
		expect(result).toMatchObject({
			success: true,
			content: original.replace("one", "one\nextra").replace("end", "END"),
			notice: expect.stringContaining("ignored"),
		})
		const clean = await strategy.applyDiff(original, block(3, ["one"], ["one", "extra"]))
		expect(clean).not.toHaveProperty("notice")
	})

	it("keeps an escaped separator as content", async () => {
		const result = await strategy.applyDiff(original, block(3, ["one"], ["one", "\\======="]))
		expect(result).toMatchObject({ success: true, content: original.replace("one", "one\n=======") })
	})

	it("still rejects the ambiguous cases", async () => {
		// The file has that line: it may belong to the SEARCH section, without escaping.
		const conflict = "ours\n=======\ntheirs\n"
		const removal = "<<<<<<< SEARCH\nours\n=======\ntheirs\n=======\n>>>>>>> REPLACE"
		expect((await strategy.applyDiff(conflict, removal)).success).toBe(false)
		// Without other content it would become a deletion.
		expect((await strategy.applyDiff(original, stray(block(3, ["one"], [])))).success).toBe(false)
		// It may be the underline of a new heading.
		const heading = stray(block(3, ["one"], ["one", "", "New title"]))
		expect((await strategy.applyDiff(original, heading)).success).toBe(false)
		// Truncated: the closing marker is missing.
		const cut = stray(block(3, ["one"], ["one", "extra"])).replace("\n>>>>>>> REPLACE", "\n")
		expect((await strategy.applyDiff(original, cut)).success).toBe(false)
		// In the middle of the replacement.
		expect((await strategy.applyDiff(original, block(3, ["one"], ["a", "=======", "b"]))).success).toBe(false)
	})

	it("gives exactly the same file as the diff without the extra line", async () => {
		let seed = 11
		const random = (n: number) => ((seed = (seed * 48271) % 2147483647) >> 8) % n
		const word = () => `${"\t".repeat(random(3))}${"abcdefgh"[random(8)]}${random(1000)}`
		for (let i = 0; i < 500; i++) {
			const lines = Array.from({ length: 5 + random(30) }, (_, n) => `${word()} ${n}`)
			const start = random(lines.length)
			const search = lines.slice(start, start + 1 + random(4))
			const replace = Array.from({ length: 2 + random(8) }, () => (random(5) ? word() : ""))
			replace.push(word(), word())
			const file = lines.join(random(2) ? "\n" : "\r\n")
			const diff = block(start + 1, search, replace)
			const clean = await strategy.applyDiff(file, diff)
			const repaired = await strategy.applyDiff(file, stray(diff))
			expect(clean.success).toBe(true)
			expect(repaired).toEqual({ ...clean, notice: expect.any(String) })
		}
	})

	it("does not lose the preview", async () => {
		const diff = `${stray(block(3, ["one"], ["one", "extra"]))}\n`
		const expected = original.replace("one", "one\nextra")
		expect((await strategy.applyPartialDiff(original, diff))?.content).toBe(expected)
	})
})

describe("applyPartialDiff", () => {
	const strategy = new MultiSearchReplaceDiffStrategy()
	const upTo = (diff: string, text: string) => diff.slice(0, diff.indexOf(text) + text.length)

	it("shows nothing until a replacement line is complete", async () => {
		const diff = block(3, ["one"], ["ONE", "extra"])
		expect(await strategy.applyPartialDiff(original, upTo(diff, "one\n"))).toBeUndefined()
		expect(await strategy.applyPartialDiff(original, upTo(diff, "=======\n"))).toBeUndefined()
		expect(await strategy.applyPartialDiff(original, upTo(diff, "ONE"))).toBeUndefined()
	})

	it("adds the replacement line by line, keeping the original lines not reached yet", async () => {
		const diff = block(3, ["one", "two", "three"], ["ONE", "TWO", "THREE", "FOUR"])
		const at = async (text: string) => (await strategy.applyPartialDiff(original, upTo(diff, text)))?.content
		expect(await at("ONE\n")).toBe(original.replace("one", "ONE"))
		expect(await at("TWO\nTHR")).toBe(original.replace("one\ntwo", "ONE\nTWO"))
		expect(await at("FOUR\n")).toBe(original.replace("one\ntwo\nthree", "ONE\nTWO\nTHREE\nFOUR"))
	})

	it("counts blocks and keeps finished ones while the next is being searched", async () => {
		const diff = `${block(3, ["one"], ["ONE"])}\n\n${block(8, ["end"], ["END"])}\n`
		const middle = await strategy.applyPartialDiff(original, upTo(diff, ":start_line:8\n-------\nend\n"))
		expect(middle).toEqual({ content: original.replace("one", "ONE"), blocks: 1 })
		const last = await strategy.applyPartialDiff(original, upTo(diff, "END\n"))
		expect(last).toEqual({ content: original.replace("one", "ONE").replace("end", "END"), blocks: 2 })
	})

	it("ignores a block that cannot be located", async () => {
		const diff = block(3, ["does not exist at all"], ["x", "y"])
		expect(await strategy.applyPartialDiff(original, `${diff}\n`)).toBeUndefined()
	})

	it("never fails and ends like applyDiff, whatever the cut", async () => {
		const files = [original, original.replace(/\n/g, "\r\n")]
		const diff = `${block(3, ["one", "two"], ["\\=======", "a"])}\n${block(5, ["three"], [])}\n${block(7, ["\tindented"], ["\tindented", "\t\tdeeper"])}\n`
		for (const file of files) {
			for (let i = 0; i <= diff.length; i++) await strategy.applyPartialDiff(file, diff.slice(0, i))
			const final = await strategy.applyDiff(file, diff)
			expect(final.success).toBe(true)
			expect((await strategy.applyPartialDiff(file, diff))?.content).toBe(final.success && final.content)
		}
	})
})
