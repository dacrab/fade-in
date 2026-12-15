import { describe, expect, it } from "vitest"
import { slugify } from "../../convex/lib/slug"
import {
	formatDate,
	formatDateShort,
	formatMonthYear,
	formatPrice,
	formatRelative,
	nextDayIso,
	todayIso,
} from "./format"

describe("formatPrice", () => {
	it.each([
		[0, "€0.00"],
		[50, "€0.50"],
		[100, "€1.00"],
		[1500, "€15.00"],
		[99999, "€999.99"],
		[123456, "€1,234.56"],
	])("formats %i cents as %s", (cents, expected) => {
		expect(formatPrice(cents)).toBe(expected)
	})

	it("falls back to a dash for non-finite values", () => {
		expect(formatPrice(Number.NaN)).toBe("—")
		expect(formatPrice(Number.POSITIVE_INFINITY)).toBe("—")
	})
})

describe("formatDateShort", () => {
	it.each([
		["2026-04-15", "15 Apr 2026"],
		["2026-01-01", "1 Jan 2026"],
		["2026-12-31", "31 Dec 2026"],
	])("formats %s as %s", (input, expected) => {
		expect(formatDateShort(input)).toBe(expected)
	})
})

describe("formatDate", () => {
	it.each([
		["2026-04-15", "Wednesday, 15 April 2026"],
		["2026-01-01", "Thursday, 1 January 2026"],
		["2026-12-31", "Thursday, 31 December 2026"],
	])("formats %s as %s", (input, expected) => {
		expect(formatDate(input)).toBe(expected)
	})

	it("falls back to a dash for malformed input", () => {
		expect(formatDate("not-a-date")).toBe("—")
		expect(formatDateShort("2026-13-40")).toBe("—")
	})
})

describe("formatRelative", () => {
	it("describes a past timestamp with 'ago'", () => {
		const past = Date.now() - 3 * 60 * 60 * 1000
		expect(formatRelative(past)).toMatch(/ago$/)
	})

	it("describes a future timestamp with 'in'", () => {
		const future = Date.now() + 3 * 60 * 60 * 1000
		expect(formatRelative(future)).toMatch(/^in /)
	})
})

describe("formatMonthYear", () => {
	it("formats month and year in the default locale", () => {
		expect(formatMonthYear(2026, 0)).toBe("January 2026")
		expect(formatMonthYear(2026, 11)).toBe("December 2026")
	})

	it("localizes month names for Greek", () => {
		expect(formatMonthYear(2026, 0, "el")).toMatch(/2026$/)
		expect(formatMonthYear(2026, 0, "el")).not.toBe(formatMonthYear(2026, 0))
	})
})

describe("todayIso / nextDayIso", () => {
	it("returns ISO dates in the expected shape", () => {
		expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
		expect(nextDayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
	})

	it("nextDayIso is exactly one day after todayIso", () => {
		const today = todayIso()
		const next = nextDayIso()
		const todayMs = new Date(`${today}T00:00:00`).getTime()
		const nextMs = new Date(`${next}T00:00:00`).getTime()
		expect(nextMs - todayMs).toBe(24 * 60 * 60 * 1000)
	})
})

describe("slugify", () => {
	it.each([
		["Hello World", "hello-world"],
		["Barbershop #1!", "barbershop-1"],
		["a  b  c", "a-b-c"],
		["--test--", "test"],
		["already-slugged", "already-slugged"],
		["Athens", "athens"],
		["Κουρείο Νίκου", "κουρειο-νικου"],
		["Café Déjà", "cafe-deja"],
	])("slugifies %s", (input, expected) => {
		expect(slugify(input)).toBe(expected)
	})
})
