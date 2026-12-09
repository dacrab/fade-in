import { describe, expect, it } from "vitest"
import el from "./el"
import en from "./en"

type Locale = Record<string, unknown>

function leaves(obj: Locale, prefix = ""): Record<string, unknown> {
	return Object.fromEntries(
		Object.entries(obj).flatMap(([key, value]) =>
			value && typeof value === "object" && !Array.isArray(value)
				? Object.entries(leaves(value as Locale, `${prefix}${key}.`))
				: [[`${prefix}${key}`, value]],
		),
	)
}

const enLeaves = leaves(en as Locale)
const elLeaves = leaves(el as Locale)

describe("English and Greek locales stay in sync", () => {
	it("have the same keys with non-empty string or array values", () => {
		for (const [name, locale, other] of [
			["English", enLeaves, elLeaves],
			["Greek", elLeaves, enLeaves],
		] as const) {
			const missing = Object.keys(locale).filter((key) => !(key in other))
			expect(missing, `${name} keys missing from the other locale`).toEqual([])

			for (const [key, value] of Object.entries(locale)) {
				expect(
					typeof value === "string" || Array.isArray(value),
					`${name}.${key} must be a string or array`,
				).toBe(true)
				if (typeof value === "string") {
					expect(value.length, `${name}.${key} is empty`).toBeGreaterThan(0)
				}
			}
		}
	})

	it("keep array values the same length", () => {
		for (const [key, value] of Object.entries(enLeaves)) {
			if (!Array.isArray(value)) continue
			const other = elLeaves[key]
			expect(
				Array.isArray(other) && other.length === value.length,
				`Array length mismatch: ${key}`,
			).toBe(true)
		}
	})
})
