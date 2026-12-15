import { describe, expect, it } from "vitest"
import { isOwnerOrAdmin, parseId, parseUserRole } from "#/types"
import { definedPatch } from "../../convex/lib/definedPatch"
import { escapeHtml } from "../../convex/lib/escapeHtml"
import {
	assertValidDuration,
	assertValidWorkingHours,
	SERVICE_CATEGORIES,
	serviceCategoryValidator,
} from "../../convex/validators"

describe("assertValidDuration", () => {
	it("accepts the inclusive 1..480 minute range", () => {
		expect(() => assertValidDuration(1)).not.toThrow()
		expect(() => assertValidDuration(480)).not.toThrow()
	})

	it("rejects zero, negatives, oversized, and non-finite durations", () => {
		for (const value of [0, -1, 481, Number.NaN, Number.POSITIVE_INFINITY]) {
			expect(() => assertValidDuration(value)).toThrow("Invalid duration")
		}
	})
})

describe("assertValidWorkingHours", () => {
	it("allows missing hours, closed days, and valid open days", () => {
		expect(() => assertValidWorkingHours(undefined)).not.toThrow()
		expect(() =>
			assertValidWorkingHours({
				monday: { open: "09:00", close: "17:00", closed: false },
				tuesday: { open: "bad", close: "bad", closed: true },
			}),
		).not.toThrow()
	})

	it("rejects malformed times and closing before opening", () => {
		expect(() =>
			assertValidWorkingHours({
				monday: { open: "9:00", close: "17:00", closed: false },
			}),
		).toThrow("Invalid opening hours")
		expect(() =>
			assertValidWorkingHours({
				monday: { open: "17:00", close: "09:00", closed: false },
			}),
		).toThrow("Closing time must be after opening time")
		expect(() =>
			assertValidWorkingHours({
				monday: { open: "09:00", close: "09:00", closed: false },
			}),
		).toThrow("Closing time must be after opening time")
	})
})

describe("serviceCategoryValidator", () => {
	it("accepts exactly the categories exposed to the service form", () => {
		expect(serviceCategoryValidator.kind).toBe("union")
		expect(
			serviceCategoryValidator.members.map((member) =>
				member.kind === "literal" ? member.value : null,
			),
		).toEqual([...SERVICE_CATEGORIES])
		expect(new Set(SERVICE_CATEGORIES).size).toBe(SERVICE_CATEGORIES.length)
	})
})

describe("definedPatch", () => {
	it("drops undefined values but keeps falsy ones", () => {
		expect(
			definedPatch({
				name: "Shop",
				description: undefined,
				count: 0,
				active: false,
				empty: "",
			}),
		).toEqual({ name: "Shop", count: 0, active: false, empty: "" })
	})

	it("returns an empty object when everything is undefined", () => {
		expect(definedPatch({ a: undefined, b: undefined })).toEqual({})
	})
})

describe("escapeHtml", () => {
	it("escapes HTML special characters and leaves safe text alone", () => {
		expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
			"&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
		)
		expect(escapeHtml("Yiannis Kourtis")).toBe("Yiannis Kourtis")
	})
})

describe("id and role helpers", () => {
	it("validates Convex document IDs strictly", () => {
		const id = "a1".repeat(16)
		expect(parseId(id)).toBe(id)
		expect(parseId("short")).toBeNull()
		expect(parseId(`${id.toUpperCase()}`)).toBeNull()
		expect(parseId(`${id}!`)).toBeNull()
	})

	it("normalizes unknown roles to customer and recognizes owners/admins", () => {
		expect(parseUserRole("admin")).toBe("admin")
		expect(parseUserRole("owner")).toBe("owner")
		expect(parseUserRole("barber")).toBe("barber")
		expect(parseUserRole("customer")).toBe("customer")
		expect(parseUserRole("superuser")).toBe("customer")
		expect(parseUserRole(null)).toBe("customer")

		expect(isOwnerOrAdmin({ role: "owner" })).toBe(true)
		expect(isOwnerOrAdmin({ role: "admin" })).toBe(true)
		expect(isOwnerOrAdmin({ role: "barber" })).toBe(false)
		expect(isOwnerOrAdmin(null)).toBe(false)
	})
})
