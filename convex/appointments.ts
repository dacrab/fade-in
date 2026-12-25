import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"
import { internal } from "./_generated/api"
import type { Doc, Id, TableNames } from "./_generated/dataModel"
import {
	internalMutation,
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
} from "./_generated/server"
import { getCurrentUser, requireAdmin, requireOwner, requireUser } from "./lib/auth"
import { definedPatch } from "./lib/definedPatch"
import {
	activeAppointmentsForBarber,
	assertBookableSlot,
	assertDurationMatches,
	DATE_RE,
	dayWindow,
	findConflicts,
	slotOptionsByBarber,
	timeOffForDate,
} from "./lib/scheduling"
import { generateSlots, weekdayOf } from "./lib/slots"
import { appointmentStatusValidator, assertValidDuration } from "./validators"

const STALE_PENDING_MS = 24 * 60 * 60 * 1000
// Bound unpaginated admin/owner reads so query cost stays predictable.
const MAX_LIST_ROWS = 500

async function assertSlotQuery(
	ctx: QueryCtx,
	barbershopId: Doc<"barbershops">["_id"],
	date: string,
	durationMinutes: number,
) {
	if (!DATE_RE.test(date)) throw new ConvexError("Invalid date format")
	assertValidDuration(durationMinutes)
	const shop = await ctx.db.get(barbershopId)
	if (shop?.isActive !== true) throw new ConvexError("Shop is not available")
	return shop
}

async function byId<T extends TableNames>(
	ctx: QueryCtx | MutationCtx,
	ids: readonly Id<T>[],
): Promise<Map<Id<T>, Doc<T>>> {
	const docs = await Promise.all(ids.map((id) => ctx.db.get(id)))
	const entries: [Id<T>, Doc<T>][] = []
	for (const [index, doc] of docs.entries()) {
		const id = ids[index]
		if (doc && id) entries.push([id, doc])
	}
	return new Map(entries)
}

async function getByPolarCheckoutId(ctx: MutationCtx, polarCheckoutId: string) {
	return ctx.db
		.query("appointments")
		.withIndex("by_polar_checkout", (q) => q.eq("polarCheckoutId", polarCheckoutId))
		.unique()
}

type BookingEmailArgs = {
	kind: "confirmation" | "newRequest" | "cancelled" | "cancelledByCustomer"
	to: string
	customerName?: string | undefined
	shopName?: string | undefined
	barberName?: string | undefined
	date: string
	startTime: string
	endTime: string
	totalPrice: number
}

/** Scheduled so the mutation stays atomic and retries cannot duplicate the email. */
async function scheduleBookingEmail(ctx: MutationCtx, args: BookingEmailArgs) {
	await ctx.scheduler.runAfter(0, internal.appointmentEmails.sendBookingEmail, definedPatch(args))
}

/** Shared email payload fields plus the docs they were read from. */
async function appointmentEmailContext(ctx: MutationCtx, appt: Doc<"appointments">) {
	const [customer, shop, barber] = await Promise.all([
		ctx.db.get(appt.customerId),
		ctx.db.get(appt.barbershopId),
		ctx.db.get(appt.barberId),
	])
	return {
		customer,
		shop,
		base: {
			shopName: shop?.name,
			barberName: barber?.name,
			date: appt.date,
			startTime: appt.startTime,
			endTime: appt.endTime,
			totalPrice: appt.totalPrice,
		},
	}
}

async function notifyStatusChange(
	ctx: MutationCtx,
	appt: Doc<"appointments">,
	status: Doc<"appointments">["status"],
	byCustomer: boolean,
) {
	const { customer, shop, base } = await appointmentEmailContext(ctx, appt)
	if (status === "confirmed" && customer?.email) {
		await scheduleBookingEmail(ctx, {
			...base,
			kind: "confirmation",
			to: customer.email,
			customerName: customer.name,
		})
		return
	}
	if (status !== "cancelled") return
	if (byCustomer) {
		const owner = shop ? await ctx.db.get(shop.ownerId) : null
		if (owner?.email) {
			await scheduleBookingEmail(ctx, {
				...base,
				kind: "cancelledByCustomer",
				to: owner.email,
				customerName: customer?.name,
			})
		}
		return
	}
	if (customer?.email) {
		await scheduleBookingEmail(ctx, {
			...base,
			kind: "cancelled",
			to: customer.email,
			customerName: customer.name,
		})
	}
}

export const getAvailableSlots = query({
	args: {
		barbershopId: v.id("barbershops"),
		barberId: v.optional(v.id("barbers")),
		date: v.string(),
		durationMinutes: v.number(),
		excludeId: v.optional(v.id("appointments")),
	},
	handler: async (ctx, args) => {
		const shop = await assertSlotQuery(ctx, args.barbershopId, args.date, args.durationMinutes)
		const weekday = weekdayOf(args.date)
		const { closed, window } = dayWindow(shop.workingHours, weekday)
		if (closed) return []

		const timeOff = await timeOffForDate(ctx, args.barbershopId, args.date)
		if (timeOff.shopClosed) return []

		const excludeId = args.excludeId
		const barberId = args.barberId
		if (barberId !== undefined) {
			const barber = await ctx.db.get(barberId)
			if (barber?.isActive !== true || barber.barbershopId !== shop._id) return []
			if (timeOff.blockedBarberIds.has(barberId)) return []

			const booked = await activeAppointmentsForBarber(ctx, barberId, args.date)
			const existing = booked.filter((a) => a._id !== excludeId)
			return generateSlots(args.durationMinutes, existing, window).map((startTime) => ({
				startTime,
				barberId,
			}))
		}

		const [barbers, booked] = await Promise.all([
			ctx.db
				.query("barbers")
				.withIndex("by_shop_active", (q) =>
					q.eq("barbershopId", args.barbershopId).eq("isActive", true),
				)
				.collect(),
			ctx.db
				.query("appointments")
				.withIndex("by_shop_date", (q) => q.eq("barbershopId", args.barbershopId).eq("date", args.date))
				.filter((q) => q.neq(q.field("status"), "cancelled"))
				.collect(),
		])
		const availableBarbers = barbers.filter((b) => !timeOff.blockedBarberIds.has(b._id))
		const appointments = booked.filter((a) => a._id !== excludeId)

		return slotOptionsByBarber(
			appointments,
			availableBarbers,
			shop.workingHours,
			weekday,
			args.durationMinutes,
		)
	},
})

export const create = mutation({
	args: {
		barbershopId: v.id("barbershops"),
		barberId: v.id("barbers"),
		serviceIds: v.array(v.id("services")),
		date: v.string(),
		startTime: v.string(),
		endTime: v.string(),
		notes: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const user = await requireUser(ctx)
		const userId = user._id
		const { shop, barber } = await assertBookableSlot(
			ctx,
			args.barbershopId,
			args.barberId,
			args.date,
			args.startTime,
			args.endTime,
		)
		if (args.serviceIds.length === 0) throw new ConvexError("At least one service required")

		const services = await Promise.all(args.serviceIds.map((id) => ctx.db.get(id)))
		const totalPrice = services.reduce((sum, s) => {
			if (!s?.isActive) throw new ConvexError("Invalid service")
			if (s.barbershopId !== args.barbershopId) throw new ConvexError("Service not from this shop")
			return sum + s.price
		}, 0)
		assertDurationMatches(services, args.startTime, args.endTime)

		const conflict = await findConflicts(ctx, {
			barberId: args.barberId,
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
		})
		if (conflict) throw new ConvexError("This time slot is no longer available.")

		// Atomic check + insert with write-conflict retry prevents double-booking.
		const appointmentId = await ctx.db.insert("appointments", {
			customerId: userId,
			barbershopId: args.barbershopId,
			barberId: args.barberId,
			serviceIds: args.serviceIds,
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
			totalPrice,
			...(args.notes !== undefined ? { notes: args.notes } : {}),
			status: "pending",
			createdAt: Date.now(),
		})

		const owner = await ctx.db.get(shop.ownerId)
		if (owner?.email) {
			await scheduleBookingEmail(ctx, {
				kind: "newRequest",
				to: owner.email,
				customerName: user.name,
				shopName: shop.name,
				barberName: barber.name,
				date: args.date,
				startTime: args.startTime,
				endTime: args.endTime,
				totalPrice,
			})
		}

		return { appointmentId, totalPrice }
	},
})

async function deleteIfUnpaidPending(ctx: MutationCtx, appt: Doc<"appointments"> | null) {
	if (appt?.status !== "pending" || appt.paymentStatus === "paid") return
	await ctx.db.delete(appt._id)
}

export const removeUnpaidOrphan = internalMutation({
	args: { id: v.id("appointments") },
	handler: async (ctx, args) => {
		await deleteIfUnpaidPending(ctx, await ctx.db.get(args.id))
	},
})

/** Reclaim slots from abandoned Polar checkouts; onsite bookings stay for the owner. */
export const sweepStalePending = internalMutation({
	args: {},
	handler: async (ctx) => {
		const cutoff = Date.now() - STALE_PENDING_MS
		const stale = await ctx.db
			.query("appointments")
			.withIndex("by_status_createdAt", (q) => q.eq("status", "pending").lt("createdAt", cutoff))
			.collect()
		for (const appt of stale) {
			if (appt.polarCheckoutId) await deleteIfUnpaidPending(ctx, appt)
		}
	},
})

export const removeUnpaidOrphanById = internalMutation({
	args: { polarCheckoutId: v.string() },
	handler: async (ctx, args) => {
		await deleteIfUnpaidPending(ctx, await getByPolarCheckoutId(ctx, args.polarCheckoutId))
	},
})

export const updateStatus = mutation({
	args: {
		id: v.id("appointments"),
		status: appointmentStatusValidator,
	},
	handler: async (ctx, args) => {
		const user = await requireUser(ctx)
		const userId = user._id

		const appt = await ctx.db.get(args.id)
		if (!appt) throw new ConvexError("Not found")

		if (appt.customerId === userId) {
			if (args.status !== "cancelled") throw new ConvexError("Customers can only cancel appointments")
		} else {
			const [shop, barber] = await Promise.all([
				ctx.db.get(appt.barbershopId),
				ctx.db.get(appt.barberId),
			])
			const isOwner = shop?.ownerId === userId
			const isAssignedBarber = barber?.userId === userId
			if (!(isOwner || isAssignedBarber) && user.role !== "admin")
				throw new ConvexError("Not authorized")
		}

		if (appt.status === args.status) return

		await ctx.db.patch(args.id, { status: args.status })
		await notifyStatusChange(ctx, appt, args.status, appt.customerId === userId)
	},
})

export const listByCustomer = query({
	args: {},
	handler: async (ctx) => {
		const user = await getCurrentUser(ctx)
		if (!user) return null

		const [appointments, reviews] = await Promise.all([
			ctx.db
				.query("appointments")
				.withIndex("by_customer", (q) => q.eq("customerId", user._id))
				.order("desc")
				.take(MAX_LIST_ROWS),
			ctx.db
				.query("reviews")
				.withIndex("by_customer", (q) => q.eq("customerId", user._id))
				.take(MAX_LIST_ROWS),
		])
		const reviewed = new Set(reviews.map((r) => r.appointmentId))

		const shops = await byId(ctx, [...new Set(appointments.map((a) => a.barbershopId))])

		const rows = appointments.map((appt) => ({
			...appt,
			shopName: shops.get(appt.barbershopId)?.name ?? "—",
			shopSlug: shops.get(appt.barbershopId)?.slug ?? "",
			hasReview: reviewed.has(appt._id),
		}))
		const upcoming = rows.filter((a) => a.status === "pending" || a.status === "confirmed")
		const past = rows.filter((a) => a.status === "completed" || a.status === "cancelled")

		return {
			counts: {
				total: rows.length,
				upcoming: upcoming.length,
				completed: rows.filter((a) => a.status === "completed").length,
				cancelled: rows.filter((a) => a.status === "cancelled").length,
			},
			upcoming,
			past: past.slice(0, 8),
		}
	},
})

export const listByShop = query({
	args: {
		barbershopId: v.id("barbershops"),
		date: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		await requireOwner(ctx, args.barbershopId)

		const date = args.date
		const rows = date
			? await ctx.db
					.query("appointments")
					.withIndex("by_shop_date", (q) => q.eq("barbershopId", args.barbershopId).eq("date", date))
					.take(MAX_LIST_ROWS)
			: await ctx.db
					.query("appointments")
					.withIndex("by_shop", (q) => q.eq("barbershopId", args.barbershopId))
					.take(MAX_LIST_ROWS)

		return rows.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
	},
})

export const listByBarber = query({
	args: { barberId: v.id("barbers"), date: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const user = await requireUser(ctx)
		const barber = await ctx.db.get(args.barberId)
		if (!barber) throw new ConvexError("Barber not found")
		if (barber.userId !== user._id) {
			await requireOwner(ctx, barber.barbershopId)
		}

		// Filter by date in the index so the 500-row cap cannot drop the selected day.
		const date = args.date
		const appointments = date
			? await ctx.db
					.query("appointments")
					.withIndex("by_barber_date", (q) => q.eq("barberId", args.barberId).eq("date", date))
					.order("desc")
					.take(MAX_LIST_ROWS)
			: await ctx.db
					.query("appointments")
					.withIndex("by_barber", (q) => q.eq("barberId", args.barberId))
					.order("desc")
					.take(MAX_LIST_ROWS)

		const sorted = appointments.sort(
			(a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime),
		)
		const shops = await byId(ctx, [...new Set(sorted.map((a) => a.barbershopId))])
		const rows = sorted.map((appt) => ({
			...appt,
			shopName: shops.get(appt.barbershopId)?.name ?? "—",
		}))
		const completed = rows.filter((a) => a.status === "completed")

		return {
			appointments: rows,
			completedCount: completed.length,
			earnings: completed.reduce((sum, a) => sum + a.totalPrice, 0),
			next: rows.find((a) => a.status === "pending" || a.status === "confirmed") ?? null,
		}
	},
})

export const confirmFromCheckout = internalMutation({
	args: {
		polarCheckoutId: v.string(),
	},
	handler: async (ctx, args) => {
		const appt = await getByPolarCheckoutId(ctx, args.polarCheckoutId)
		// Acknowledge missing appointments: Polar retries non-2xx forever; log for manual refund.
		if (!appt) {
			// biome-ignore lint/suspicious/noConsole: paid checkout with no appointment needs a durable record
			console.error(`Polar checkout ${args.polarCheckoutId} succeeded but has no appointment`)
			return
		}
		if (appt.status !== "pending") return // already confirmed
		await ctx.db.patch(appt._id, { status: "confirmed", paymentStatus: "paid" })

		const { customer, base } = await appointmentEmailContext(ctx, appt)
		if (customer?.email) {
			await scheduleBookingEmail(ctx, {
				...base,
				kind: "confirmation",
				to: customer.email,
				customerName: customer.name,
			})
		}
	},
})

/** Internal-only: prevents attaching a paid checkout to another booking. */
export const setPolarCheckout = internalMutation({
	args: {
		id: v.id("appointments"),
		polarCheckoutId: v.string(),
	},
	handler: async (ctx, args) => {
		const appt = await ctx.db.get(args.id)
		if (!appt) throw new ConvexError("Not found")
		if (appt.polarCheckoutId) throw new ConvexError("Checkout already set for this appointment")
		await ctx.db.patch(args.id, {
			polarCheckoutId: args.polarCheckoutId,
			paymentStatus: "unpaid",
		})
	},
})

export const getBookingDetails = query({
	args: { id: v.id("appointments") },
	handler: async (ctx, args) => {
		const user = await getCurrentUser(ctx)
		if (!user) return null

		const appointment = await ctx.db.get(args.id)
		if (!appointment) return null

		const [shop, barber] = await Promise.all([
			ctx.db.get(appointment.barbershopId),
			ctx.db.get(appointment.barberId),
		])
		const allowed =
			appointment.customerId === user._id ||
			shop?.ownerId === user._id ||
			user.role === "admin" ||
			barber?.userId === user._id
		if (!allowed) return null

		const serviceDocs = await Promise.all(appointment.serviceIds.map((id) => ctx.db.get(id)))
		const services = serviceDocs.flatMap((service) => (service?.isActive ? [service] : []))

		return { appointment, shop, services, barber }
	},
})

export const reschedule = mutation({
	args: {
		id: v.id("appointments"),
		date: v.string(),
		startTime: v.string(),
		endTime: v.string(),
	},
	handler: async (ctx, args) => {
		const user = await requireUser(ctx)
		const appt = await ctx.db.get(args.id)
		if (!appt) throw new ConvexError("Not found")
		if (appt.status === "completed" || appt.status === "cancelled")
			throw new ConvexError("Only upcoming appointments can be rescheduled")

		if (appt.customerId !== user._id && user.role !== "admin") {
			const barber = await ctx.db.get(appt.barberId)
			if (barber?.userId !== user._id) await requireOwner(ctx, appt.barbershopId)
		}

		// Keep the duration consistent with booked services, as `create` enforces.
		const services = await Promise.all(appt.serviceIds.map((id) => ctx.db.get(id)))
		assertDurationMatches(services, args.startTime, args.endTime)

		await assertBookableSlot(
			ctx,
			appt.barbershopId,
			appt.barberId,
			args.date,
			args.startTime,
			args.endTime,
		)

		const conflict = await findConflicts(ctx, {
			barberId: appt.barberId,
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
			excludeId: appt._id,
		})
		if (conflict) throw new ConvexError("This time slot is no longer available.")

		await ctx.db.patch(args.id, {
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
		})
	},
})

export const listAllWithDetails = query({
	args: { paginationOpts: paginationOptsValidator },
	handler: async (ctx, args) => {
		await requireAdmin(ctx)

		const page = await ctx.db.query("appointments").order("desc").paginate(args.paginationOpts)
		const appts = page.page

		const [shops, barbers, customers] = await Promise.all([
			byId(ctx, [...new Set(appts.map((a) => a.barbershopId))]),
			byId(ctx, [...new Set(appts.map((a) => a.barberId))]),
			byId(ctx, [...new Set(appts.map((a) => a.customerId))]),
		])

		return {
			...page,
			page: appts.map((a) => ({
				...a,
				shopName: shops.get(a.barbershopId)?.name ?? "—",
				barberName: barbers.get(a.barberId)?.name ?? "—",
				customerName: customers.get(a.customerId)?.name ?? "—",
			})),
		}
	},
})

export const getShopStats = query({
	args: { barbershopId: v.id("barbershops") },
	handler: async (ctx, args) => {
		await requireOwner(ctx, args.barbershopId)

		const now = new Date()
		const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
		const stats = {
			totalRevenue: 0,
			monthRevenue: 0,
			completedCount: 0,
			totalCount: 0,
			pendingCount: 0,
			cancelledCount: 0,
		}

		for await (const appt of ctx.db
			.query("appointments")
			.withIndex("by_shop", (q) => q.eq("barbershopId", args.barbershopId))) {
			stats.totalCount++
			if (appt.status === "cancelled") {
				stats.cancelledCount++
			} else if (appt.status === "completed") {
				stats.completedCount++
				stats.totalRevenue += appt.totalPrice
				if (appt.date.startsWith(month)) stats.monthRevenue += appt.totalPrice
			} else {
				stats.pendingCount++
			}
		}

		return {
			...stats,
			completionRate:
				stats.totalCount > 0 ? Math.round((stats.completedCount / stats.totalCount) * 100) : 0,
		}
	},
})
