import { ConvexError, v } from "convex/values"
import type { Id } from "./_generated/dataModel"
import { type MutationCtx, mutation, query } from "./_generated/server"
import { getCurrentUser, requireOwner, requireUser } from "./lib/auth"
import { DATE_RE } from "./lib/scheduling"

async function assertCanManage(
	ctx: MutationCtx,
	barbershopId: Id<"barbershops">,
	barberId: Id<"barbers"> | undefined,
) {
	const user = await requireUser(ctx)
	const shop = await ctx.db.get(barbershopId)
	if (!shop) throw new ConvexError("Not found")
	const isOwner = shop.ownerId === user._id
	if (barberId === undefined) {
		if (!isOwner) throw new ConvexError("Not authorized")
		return
	}
	const barber = await ctx.db.get(barberId)
	if (!barber || barber.barbershopId !== barbershopId)
		throw new ConvexError("Invalid barber for this shop")
	if (!isOwner && barber.userId !== user._id) throw new ConvexError("Not authorized")
}

export const listForShop = query({
	args: { barbershopId: v.id("barbershops") },
	handler: async (ctx, args) => {
		await requireOwner(ctx, args.barbershopId)
		return ctx.db
			.query("timeOff")
			.withIndex("by_shop_date", (q) => q.eq("barbershopId", args.barbershopId))
			.order("asc")
			.collect()
	},
})

export const listMine = query({
	args: {},
	handler: async (ctx) => {
		const user = await getCurrentUser(ctx)
		if (!user) return []
		const barber = await ctx.db
			.query("barbers")
			.withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
			.first()
		if (!barber) return []
		return ctx.db
			.query("timeOff")
			.withIndex("by_barber_date", (q) => q.eq("barberId", barber._id))
			.order("asc")
			.collect()
	},
})

export const create = mutation({
	args: {
		barbershopId: v.id("barbershops"),
		barberId: v.optional(v.id("barbers")),
		date: v.string(),
		reason: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		await assertCanManage(ctx, args.barbershopId, args.barberId)
		if (!DATE_RE.test(args.date)) throw new ConvexError("Invalid date format")

		const existing = await ctx.db
			.query("timeOff")
			.withIndex("by_shop_date", (q) => q.eq("barbershopId", args.barbershopId).eq("date", args.date))
			.collect()
		if (existing.some((row) => row.barberId === args.barberId))
			throw new ConvexError("Date is already blocked")

		const reason = args.reason?.trim()
		return ctx.db.insert("timeOff", {
			barbershopId: args.barbershopId,
			...(args.barberId !== undefined ? { barberId: args.barberId } : {}),
			date: args.date,
			...(reason ? { reason } : {}),
			createdAt: Date.now(),
		})
	},
})

export const remove = mutation({
	args: { id: v.id("timeOff") },
	handler: async (ctx, args) => {
		const row = await ctx.db.get(args.id)
		if (!row) throw new ConvexError("Not found")
		await assertCanManage(ctx, row.barbershopId, row.barberId)
		await ctx.db.delete(args.id)
	},
})
