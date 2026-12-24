import { ConvexError, v } from "convex/values"
import { type MutationCtx, mutation, query } from "./_generated/server"
import { getCurrentUser, requireOwner } from "./lib/auth"
import { definedPatch } from "./lib/definedPatch"

async function resolveAccountUser(ctx: MutationCtx, email?: string) {
	const normalized = email?.trim()
	if (!normalized) return

	const user = await ctx.db
		.query("users")
		.withIndex("by_email", (q) => q.eq("email", normalized.toLowerCase()))
		.first()
	if (!user) throw new ConvexError("No account found with that email")
	if (user.role === "customer") await ctx.db.patch(user._id, { role: "barber" })
	return user
}

export const listByShop = query({
	args: { barbershopId: v.id("barbershops") },
	handler: async (ctx, args) => {
		return ctx.db
			.query("barbers")
			.withIndex("by_shop_active", (q) => q.eq("barbershopId", args.barbershopId).eq("isActive", true))
			.collect()
	},
})

export const getMyBarber = query({
	args: {},
	handler: async (ctx) => {
		const user = await getCurrentUser(ctx)
		if (!user) return null
		return ctx.db
			.query("barbers")
			.withIndex("by_user_active", (q) => q.eq("userId", user._id).eq("isActive", true))
			.first()
	},
})

export const create = mutation({
	args: {
		barbershopId: v.id("barbershops"),
		name: v.string(),
		bio: v.optional(v.string()),
		specializations: v.optional(v.array(v.string())),
		accountEmail: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		await requireOwner(ctx, args.barbershopId)

		const { specializations, accountEmail, ...rest } = args
		const user = await resolveAccountUser(ctx, accountEmail)

		return ctx.db.insert("barbers", {
			...rest,
			specializations: specializations ?? [],
			...(user ? { userId: user._id } : {}),
			isActive: true,
		})
	},
})

export const update = mutation({
	args: {
		id: v.id("barbers"),
		name: v.optional(v.string()),
		bio: v.optional(v.string()),
		specializations: v.optional(v.array(v.string())),
		accountEmail: v.optional(v.string()),
		isActive: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		const barber = await ctx.db.get(args.id)
		if (!barber) throw new ConvexError("Not found")

		await requireOwner(ctx, barber.barbershopId)

		const { id, accountEmail, ...fields } = args
		const user = await resolveAccountUser(ctx, accountEmail)

		return ctx.db.patch(id, definedPatch({ ...fields, userId: user?._id }))
	},
})

export const remove = mutation({
	args: { id: v.id("barbers") },
	handler: async (ctx, args) => {
		const barber = await ctx.db.get(args.id)
		if (!barber) throw new ConvexError("Not found")

		await requireOwner(ctx, barber.barbershopId)

		return ctx.db.patch(args.id, { isActive: false })
	},
})
