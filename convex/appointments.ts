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
import {
	activeAppointmentsForBarber,
	assertBookableSlot,
	assertDurationMatches,
	DATE_RE,
	dayWindow,
	findConflicts,
	slotOptionsByBarber,
} from "./lib/scheduling"
import { generateSlots, weekdayOf } from "./lib/slots"
import { appointmentStatusValidator, MAX_DURATION_MINUTES } from "./validators"

const STALE_PENDING_MS = 24 * 60 * 60 * 1000
// Bound for admin/owner list reads (those screens are not paginated) so query
// cost stays predictable as data grows.
const MAX_LIST_ROWS = 500

/** Shared guards for the slot-availability queries; returns the active shop. */
async function assertSlotQuery(
	ctx: QueryCtx,
	barbershopId: Doc<"barbershops">["_id"],
	date: string,
	durationMinutes: number,
) {
	if (!DATE_RE.test(date)) throw new ConvexError("Invalid date format")
	if (durationMinutes < 1 || durationMinutes > MAX_DURATION_MINUTES)
		throw new ConvexError("Invalid duration")
	const shop = await ctx.db.get(barbershopId)
	if (shop?.isActive !== true) throw new ConvexError("Shop is not available")
	return shop
}

/** Fetch documents by id into a lookup map, skipping ids with no document. */
async function byId<T extends TableNames>(
	ctx: QueryCtx | MutationCtx,
	ids: readonly Id<T>[],
): Promise<Map<Id<T>, Doc<T>>> {
	const docs = await Promise.all(ids.map((id) => ctx.db.get(id)))
	return new Map(docs.flatMap((doc, i) => (doc ? [[ids[i] as Id<T>, doc] as const] : [])))
}

async function getByPolarCheckoutId(ctx: MutationCtx, polarCheckoutId: string) {
	return ctx.db
		.query("appointments")
		.withIndex("by_polar_checkout", (q) => q.eq("polarCheckoutId", polarCheckoutId))
		.unique()
}

type BookingEmailArgs = {
	kind: "confirmation" | "newRequest"
	to: string
	customerName?: string
	shopName?: string
	barberName?: string
	date: string
	startTime: string
	endTime: string
	totalPrice: number
}

/** Scheduled so the mutation stays atomic and a retry cannot duplicate the email. */
async function scheduleBookingEmail(ctx: MutationCtx, args: BookingEmailArgs) {
	await ctx.scheduler.runAfter(0, internal.appointmentEmails.sendBookingEmail, args)
}

export const getAvailableSlots = query({
	args: {
		barbershopId: v.id("barbershops"),
		barberId: v.id("barbers"),
		date: v.string(),
		durationMinutes: v.number(),
	},
	handler: async (ctx, args) => {
		const shop = await assertSlotQuery(ctx, args.barbershopId, args.date, args.durationMinutes)

		const barber = await ctx.db.get(args.barberId)
		if (barber?.isActive !== true || barber.barbershopId !== args.barbershopId) return []
		const { closed, window } = dayWindow(shop.workingHours, weekdayOf(args.date))
		if (closed) return []

		const existing = await activeAppointmentsForBarber(ctx, args.barberId, args.date)
		return generateSlots(args.durationMinutes, existing, window)
	},
})

export const getAvailableSlotsForShop = query({
	args: {
		barbershopId: v.id("barbershops"),
		date: v.string(),
		durationMinutes: v.number(),
	},
	handler: async (ctx, args) => {
		const shop = await assertSlotQuery(ctx, args.barbershopId, args.date, args.durationMinutes)

		const weekday = weekdayOf(args.date)
		if (shop.workingHours?.[weekday]?.closed) return []

		const [barbers, appointments] = await Promise.all([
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

		return slotOptionsByBarber(
			appointments,
			barbers,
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

		// The conflict check above plus this insert run in a single mutation, which
		// Convex executes atomically and retries on write conflicts, so two
		// concurrent bookings cannot both claim the same slot.
		const appointmentId = await ctx.db.insert("appointments", {
			customerId: userId,
			barbershopId: args.barbershopId,
			barberId: args.barberId,
			serviceIds: args.serviceIds,
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
			totalPrice,
			notes: args.notes,
			status: "pending",
			createdAt: Date.now(),
		})

		// Notify the shop owner so they can review the request.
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

/** Delete an appointment only if it is still pending and unpaid. */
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

/**
 * Reclaims slots held by abandoned Polar checkouts: deletes pending, unpaid
 * appointments that carry a checkout id. Onsite ("pay at the shop") bookings
 * have no checkout id and are left for the owner to confirm or cancel.
 */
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
			const shop = await ctx.db.get(appt.barbershopId)
			if (!shop || (shop.ownerId !== userId && user.role !== "admin"))
				throw new ConvexError("Not authorized")
		}

		await ctx.db.patch(args.id, { status: args.status })
	},
})

/** Customer dashboard data: appointments grouped and joined with shop + review state. */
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
			// Dashboard shows only the most recent past visits; counts above cover all rows.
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

		// Chronological by day and start time; `take` returns a fresh array.
		return rows.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
	},
})

/** Barber schedule for a day: sorted, joined with shop names, with day totals. */
export const listByBarber = query({
	args: { barberId: v.id("barbers"), date: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const user = await requireUser(ctx)
		const barber = await ctx.db.get(args.barberId)
		if (!barber) throw new ConvexError("Barber not found")
		// The barber themself or the owning shop's owner may view the schedule.
		if (barber.userId !== user._id) {
			await requireOwner(ctx, barber.barbershopId)
		}

		// Filter in the index, not in JS: taking the newest 500 rows and then
		// filtering by date silently drops the selected day once a barber has
		// more than 500 lifetime appointments.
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

		// `take` returns a fresh array, so an in-place sort is safe here.
		const sorted = appointments.sort((a, b) => a.startTime.localeCompare(b.startTime))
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
		// A checkout whose appointment is gone (swept as stale, or created
		// outside this app) must still be acknowledged: Polar retries any
		// non-2xx response, so throwing here would retry forever. Log it instead,
		// so a paid checkout with no appointment stays visible for manual refund.
		if (!appt) {
			// biome-ignore lint/suspicious/noConsole: paid checkout with no appointment needs a durable record
			console.error(`Polar checkout ${args.polarCheckoutId} succeeded but has no appointment`)
			return
		}
		if (appt.status !== "pending") return // already confirmed
		await ctx.db.patch(appt._id, { status: "confirmed", paymentStatus: "paid" })

		// Confirmation email is sent only once payment has actually succeeded.
		const [customer, shop, barber] = await Promise.all([
			ctx.db.get(appt.customerId),
			ctx.db.get(appt.barbershopId),
			ctx.db.get(appt.barberId),
		])
		if (customer?.email) {
			await scheduleBookingEmail(ctx, {
				kind: "confirmation",
				to: customer.email,
				customerName: customer.name,
				shopName: shop?.name,
				barberName: barber?.name,
				date: appt.date,
				startTime: appt.startTime,
				endTime: appt.endTime,
				totalPrice: appt.totalPrice,
			})
		}
	},
})

/**
 * Internal-only: the client must never be able to (re)assign a checkout id to
 * an appointment, which would let it attach a paid checkout to another booking.
 */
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

/** Appointment detail with its shop, services and barber in one read. */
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

		const shopServices = await ctx.db
			.query("services")
			.withIndex("by_shop_active", (q) =>
				q.eq("barbershopId", appointment.barbershopId).eq("isActive", true),
			)
			.collect()
		const bookedIds = new Set(appointment.serviceIds)
		const services = shopServices.filter((service) => bookedIds.has(service._id))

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
			await requireOwner(ctx, appt.barbershopId)
		}

		// Keep the booked duration consistent with the appointment's services, as
		// `create` enforces — otherwise a reschedule could shrink or stretch a slot.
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

		// Resolve each referenced entity once instead of once per appointment.
		const [shops, barbers, customers] = await Promise.all([
			byId(ctx, [...new Set(appts.map((a) => a.barbershopId))]),
			byId(ctx, [...new Set(appts.map((a) => a.barberId))]),
			byId(ctx, [...new Set(appts.map((a) => a.customerId))]),
		])
		const shopNames = new Map([...shops].map(([id, s]) => [id, s.name]))
		const barberNames = new Map([...barbers].map(([id, b]) => [id, b.name]))
		const customerNames = new Map([...customers].map(([id, c]) => [id, c.name]))

		return {
			...page,
			page: appts.map((a) => ({
				...a,
				shopName: shopNames.get(a.barbershopId) ?? "—",
				barberName: barberNames.get(a.barberId) ?? "—",
				customerName: customerNames.get(a.customerId) ?? "—",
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
