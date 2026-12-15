import { describe, expect, it } from "vitest"
import { generateSlots, weekdayOf } from "../../convex/lib/slots"

describe("weekdayOf", () => {
	it("maps ISO dates to Monday-first weekday names", () => {
		expect(weekdayOf("2026-12-07")).toBe("monday")
		expect(weekdayOf("2026-12-12")).toBe("saturday")
		expect(weekdayOf("2026-12-13")).toBe("sunday")
	})
})

describe("generateSlots — appointment slot algorithm", () => {
	it("generates half-hour slots from 09:00 through 18:30", () => {
		const slots = generateSlots(30, [])
		expect(slots).toHaveLength(20)
		expect(slots.slice(0, 3)).toEqual(["09:00", "09:30", "10:00"])
		expect(slots.at(-1)).toBe("18:30")
	})

	it("uses the requested duration and drops slots past closing", () => {
		const slots = generateSlots(60, [])
		expect(slots).toHaveLength(19)
		expect(slots[0]).toBe("09:00")
		expect(slots.at(-1)).toBe("18:00")
		expect(generateSlots(90, []).at(-1)).toBe("17:30")
		expect(generateSlots(660, [])).toHaveLength(0)
	})

	it("excludes overlapping slots while keeping adjacent ones", () => {
		const exact = generateSlots(30, [{ startTime: "10:00", endTime: "10:30" }])
		expect(exact).toContain("09:30")
		expect(exact).not.toContain("10:00")
		expect(generateSlots(30, [{ startTime: "09:00", endTime: "09:30" }])).toContain("09:30")
		expect(generateSlots(30, [{ startTime: "10:15", endTime: "10:45" }])).not.toContain("10:00")
	})

	it("blocks every slot overlapping a long appointment", () => {
		const slots = generateSlots(30, [{ startTime: "09:00", endTime: "11:00" }])
		for (const blocked of ["09:00", "09:30", "10:00", "10:30"]) {
			expect(slots).not.toContain(blocked)
		}
		expect(slots).toContain("11:00")
	})

	it("handles gaps and back-to-back appointments", () => {
		const slots = generateSlots(30, [
			{ startTime: "09:00", endTime: "09:30" },
			{ startTime: "11:00", endTime: "11:30" },
		])
		expect(slots).not.toContain("09:00")
		expect(slots).toContain("09:30")
		expect(slots).not.toContain("11:00")
		expect(slots).toContain("11:30")

		const backToBack = generateSlots(30, [
			{ startTime: "09:00", endTime: "09:30" },
			{ startTime: "09:30", endTime: "10:00" },
			{ startTime: "10:00", endTime: "10:30" },
		])
		expect(backToBack).not.toContain("10:00")
		expect(backToBack).toContain("10:30")
	})

	it("returns empty when all slots are blocked", () => {
		expect(generateSlots(30, [{ startTime: "09:00", endTime: "19:00" }])).toHaveLength(0)
	})

	it("handles appointments crossing working hours", () => {
		const before = generateSlots(30, [{ startTime: "08:00", endTime: "09:30" }])
		expect(before).not.toContain("09:00")
		expect(before).toContain("09:30")
		const after = generateSlots(30, [{ startTime: "18:30", endTime: "20:00" }])
		expect(after).not.toContain("18:30")
		expect(after).toContain("18:00")
	})
})
