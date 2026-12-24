import { describe, expect, it } from "vitest"
import { parseId } from "#/types"
import type { TableNames } from "#convex/_generated/dataModel"
import {
	assertDurationMatches,
	dayWindow,
	slotOptionsByBarber,
	summarizeTimeOff,
} from "#convex/lib/scheduling"
import { addMinutes, overlaps, timeToMinutes } from "#convex/lib/slots"

function testId<T extends TableNames>(char: string) {
	const id = parseId<T>(char.repeat(32))
	if (!id) throw new Error("invalid test id")
	return id
}

const BARBER_A = testId<"barbers">("a")
const BARBER_B = testId<"barbers">("b")

describe("slot time helpers", () => {
	it("converts times to minutes and adds durations", () => {
		expect(timeToMinutes("09:30")).toBe(570)
		expect(addMinutes("09:30", 90)).toBe("11:00")
		expect(addMinutes("18:30", 30)).toBe("19:00")
	})

	it("treats adjacent intervals as non-overlapping", () => {
		expect(overlaps("10:00", "10:30", { startTime: "10:00", endTime: "10:30" })).toBe(true)
		expect(overlaps("09:30", "10:00", { startTime: "10:00", endTime: "10:30" })).toBe(false)
		expect(overlaps("10:30", "11:00", { startTime: "10:00", endTime: "10:30" })).toBe(false)
	})
})

describe("dayWindow", () => {
	it("uses the shop hours for an open day and flags closed days", () => {
		const hours = {
			monday: { open: "10:00", close: "18:00", closed: false },
			tuesday: { open: "09:00", close: "17:00", closed: true },
		}
		expect(dayWindow(hours, "monday")).toEqual({
			closed: false,
			window: { startMinute: 600, endMinute: 1080 },
		})
		expect(dayWindow(hours, "tuesday")).toEqual({ closed: true })
	})

	it("omits the window when the day has no config or shops have no hours", () => {
		expect(dayWindow(undefined, "monday")).toEqual({ closed: false })
		expect(dayWindow({}, "monday")).toEqual({ closed: false })
	})
})

describe("assertDurationMatches", () => {
	it("accepts the exact sum of service durations and rejects mismatches", () => {
		expect(() =>
			assertDurationMatches(
				[{ durationMinutes: 30 }, { durationMinutes: 15 }, null],
				"10:00",
				"10:45",
			),
		).not.toThrow()
		expect(() => assertDurationMatches([{ durationMinutes: 30 }], "10:00", "10:45")).toThrow(
			"The selected time does not match the service duration",
		)
	})
})

describe("slotOptionsByBarber", () => {
	const weekday = "monday"
	const duration = 30

	it("maps each start time to the first available barber and sorts by time", () => {
		const options = slotOptionsByBarber(
			[
				{ barberId: BARBER_A, startTime: "10:00", endTime: "10:30" },
				{ barberId: BARBER_B, startTime: "11:00", endTime: "11:30" },
			],
			[{ _id: BARBER_A }, { _id: BARBER_B }],
			{ monday: { open: "09:00", close: "12:00", closed: false } },
			weekday,
			duration,
		)

		expect(options[0]).toEqual({ startTime: "09:00", barberId: BARBER_A })
		expect(options.find((o) => o.startTime === "10:00")).toEqual({
			startTime: "10:00",
			barberId: BARBER_B,
		})
		expect(options.find((o) => o.startTime === "10:30")).toEqual({
			startTime: "10:30",
			barberId: BARBER_A,
		})
		// 11:30 is the last 30-min slot ending at 12:00.
		expect(options.at(-1)).toEqual({ startTime: "11:30", barberId: BARBER_A })
	})

	it("returns no options on closed days or when there are no barbers", () => {
		expect(
			slotOptionsByBarber(
				[],
				[{ _id: BARBER_A }],
				{ monday: { open: "09:00", close: "12:00", closed: true } },
				weekday,
				duration,
			),
		).toEqual([])
		expect(slotOptionsByBarber([], [], undefined, weekday, duration)).toEqual([])
	})
})

describe("summarizeTimeOff", () => {
	it("flags a shop-wide day off and collects blocked barber ids", () => {
		const summary = summarizeTimeOff([{}, { barberId: BARBER_A }, { barberId: BARBER_B }])
		expect(summary.shopClosed).toBe(true)
		expect(summary.blockedBarberIds.has(BARBER_A)).toBe(true)
		expect(summary.blockedBarberIds.has(BARBER_B)).toBe(true)
	})

	it("does not flag shop closure when only barbers are blocked", () => {
		const summary = summarizeTimeOff([{ barberId: BARBER_A }])
		expect(summary.shopClosed).toBe(false)
		expect(summary.blockedBarberIds.has(BARBER_A)).toBe(true)
	})

	it("returns an open summary for no rows", () => {
		const summary = summarizeTimeOff([])
		expect(summary.shopClosed).toBe(false)
		expect(summary.blockedBarberIds.size).toBe(0)
	})
})
