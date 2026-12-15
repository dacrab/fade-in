import type { Infer } from "convex/values"
import { ConvexError, v } from "convex/values"

const dayHours = v.object({ open: v.string(), close: v.string(), closed: v.boolean() })

export const TIME_RE = /^\d{2}:\d{2}$/
const MAX_DURATION_MINUTES = 480

export const userRoleValidator = v.union(
	v.literal("customer"),
	v.literal("owner"),
	v.literal("barber"),
	v.literal("admin"),
)

export const appointmentStatusValidator = v.union(
	v.literal("pending"),
	v.literal("confirmed"),
	v.literal("completed"),
	v.literal("cancelled"),
)

export const paymentStatusValidator = v.union(v.literal("unpaid"), v.literal("paid"))

export const SERVICE_CATEGORIES = [
	"haircut",
	"beard",
	"shave",
	"coloring",
	"treatment",
	"other",
] as const

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]

export const serviceCategoryValidator = v.union(
	...SERVICE_CATEGORIES.map((category) => v.literal(category)),
)

/** Duration bounds the schema validator cannot express (v.number() has no range). */
export function assertValidDuration(durationMinutes: number) {
	if (!(durationMinutes >= 1 && durationMinutes <= MAX_DURATION_MINUTES))
		throw new ConvexError("Invalid duration")
}

export const workingHoursValidator = v.optional(
	v.object({
		monday: v.optional(dayHours),
		tuesday: v.optional(dayHours),
		wednesday: v.optional(dayHours),
		thursday: v.optional(dayHours),
		friday: v.optional(dayHours),
		saturday: v.optional(dayHours),
		sunday: v.optional(dayHours),
	}),
)

type WorkingHoursInput = Infer<typeof workingHoursValidator>

/** Semantic check beyond the schema validator: open days need valid HH:mm with close > open. */
export function assertValidWorkingHours(hours: WorkingHoursInput) {
	if (!hours) return
	for (const [day, h] of Object.entries(hours)) {
		if (!h || h.closed) continue
		if (!(TIME_RE.test(h.open) && TIME_RE.test(h.close))) {
			throw new ConvexError(`Invalid opening hours for ${day}`)
		}
		if (h.close <= h.open) {
			throw new ConvexError(`Closing time must be after opening time on ${day}`)
		}
	}
}

export const socialLinksValidator = v.optional(
	v.object({
		instagram: v.optional(v.string()),
		facebook: v.optional(v.string()),
		website: v.optional(v.string()),
	}),
)
