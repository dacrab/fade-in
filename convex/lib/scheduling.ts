import { ConvexError } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { TIME_RE } from "../validators"
import {
	type DayWindow,
	DEFAULT_WINDOW,
	generateSlots,
	overlaps,
	SLOT_CONFIG,
	timeToMinutes,
	type WeekDay,
	weekdayOf,
} from "./slots"

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export interface TimeOffSummary {
	shopClosed: boolean
	blockedBarberIds: ReadonlySet<Id<"barbers">>
}

export function summarizeTimeOff(rows: readonly { barberId?: Id<"barbers"> }[]): TimeOffSummary {
	const blockedBarberIds = new Set<Id<"barbers">>()
	let shopClosed = false
	for (const row of rows) {
		if (row.barberId === undefined) shopClosed = true
		else blockedBarberIds.add(row.barberId)
	}
	return { shopClosed, blockedBarberIds }
}

export async function timeOffForDate(
	ctx: QueryCtx | MutationCtx,
	barbershopId: Id<"barbershops">,
	date: string,
): Promise<TimeOffSummary> {
	const rows = await ctx.db
		.query("timeOff")
		.withIndex("by_shop_date", (q) => q.eq("barbershopId", barbershopId).eq("date", date))
		.collect()
	return summarizeTimeOff(rows)
}

export async function activeAppointmentsForBarber(
	ctx: QueryCtx | MutationCtx,
	barberId: Id<"barbers">,
	date: string,
) {
	return ctx.db
		.query("appointments")
		.withIndex("by_barber_date", (q) => q.eq("barberId", barberId).eq("date", date))
		.filter((q) => q.neq(q.field("status"), "cancelled"))
		.collect()
}

export async function findConflicts(
	ctx: MutationCtx,
	args: {
		barberId: Id<"barbers">
		date: string
		startTime: string
		endTime: string
		excludeId?: Id<"appointments">
	},
) {
	const existing = await activeAppointmentsForBarber(ctx, args.barberId, args.date)
	return existing.some((a) => a._id !== args.excludeId && overlaps(args.startTime, args.endTime, a))
}

export function dayWindow(
	shopHours: Doc<"barbershops">["workingHours"],
	weekday: WeekDay,
): { closed: boolean; window?: DayWindow } {
	const shopDay = shopHours?.[weekday]
	if (shopDay?.closed) return { closed: true }
	if (!shopDay) return { closed: false }
	return {
		closed: false,
		window: { startMinute: timeToMinutes(shopDay.open), endMinute: timeToMinutes(shopDay.close) },
	}
}

export async function assertBookableSlot(
	ctx: MutationCtx,
	barbershopId: Id<"barbershops">,
	barberId: Id<"barbers">,
	date: string,
	startTime: string,
	endTime: string,
) {
	if (!DATE_RE.test(date)) throw new ConvexError("Invalid date format")
	if (!(TIME_RE.test(startTime) && TIME_RE.test(endTime)))
		throw new ConvexError("Invalid time format")
	if (startTime >= endTime) throw new ConvexError("Invalid time range")

	const shop = await ctx.db.get(barbershopId)
	if (shop?.isActive !== true) throw new ConvexError("Shop is not available")

	const barber = await ctx.db.get(barberId)
	if (!barber || barber.barbershopId !== barbershopId)
		throw new ConvexError("Invalid barber for this shop")
	if (barber.isActive !== true) throw new ConvexError("Barber is not available")

	const { closed, window } = dayWindow(shop.workingHours, weekdayOf(date))
	if (closed) throw new ConvexError("Barber is not available on this date")

	const timeOff = await timeOffForDate(ctx, barbershopId, date)
	if (timeOff.shopClosed) throw new ConvexError("Shop is closed on this date")
	if (timeOff.blockedBarberIds.has(barberId))
		throw new ConvexError("Barber is not available on this date")

	const openMinute = window?.startMinute ?? DEFAULT_WINDOW.startMinute
	const closeMinute = window?.endMinute ?? DEFAULT_WINDOW.endMinute
	const start = timeToMinutes(startTime)
	if (
		start < openMinute ||
		timeToMinutes(endTime) > closeMinute ||
		(start - openMinute) % SLOT_CONFIG.INTERVAL_MINUTES !== 0
	)
		throw new ConvexError("Time is outside of operating hours")

	return { shop, barber }
}

export function assertDurationMatches(
	services: ({ durationMinutes: number } | null)[],
	startTime: string,
	endTime: string,
) {
	const expectedDuration = services.reduce((sum, s) => sum + (s?.durationMinutes ?? 0), 0)
	const requestedDuration = timeToMinutes(endTime) - timeToMinutes(startTime)
	if (requestedDuration !== expectedDuration)
		throw new ConvexError("The selected time does not match the service duration")
}

export function slotOptionsByBarber(
	appointments: readonly Pick<Doc<"appointments">, "barberId" | "startTime" | "endTime">[],
	barbers: readonly Pick<Doc<"barbers">, "_id">[],
	shopHours: Doc<"barbershops">["workingHours"],
	weekday: WeekDay,
	durationMinutes: number,
): { startTime: string; barberId: Id<"barbers"> }[] {
	const byBarber = new Map<string, Pick<Doc<"appointments">, "startTime" | "endTime">[]>()
	for (const appt of appointments) {
		const list = byBarber.get(appt.barberId)
		if (list) list.push(appt)
		else byBarber.set(appt.barberId, [appt])
	}

	const { closed, window } = dayWindow(shopHours, weekday)
	if (closed) return []

	const earliest = new Map<string, Id<"barbers">>()
	for (const barber of barbers) {
		for (const startTime of generateSlots(durationMinutes, byBarber.get(barber._id) ?? [], window)) {
			if (!earliest.has(startTime)) earliest.set(startTime, barber._id)
		}
	}

	return [...earliest.entries()]
		.map(([startTime, barberId]) => ({ startTime, barberId }))
		.sort((a, b) => a.startTime.localeCompare(b.startTime))
}
