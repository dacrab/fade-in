import { ConvexError, v } from "convex/values"
import { z } from "zod"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { action } from "./_generated/server"
import { publicSiteUrlSchema } from "./lib/env"

/** Public app URL for redirects (CONVEX_SITE_URL is Convex's own HTTP domain). */
function publicSiteUrl(): string {
	const parsed = publicSiteUrlSchema.safeParse(process.env["PUBLIC_SITE_URL"])
	if (!parsed.success) {
		throw new ConvexError(parsed.error.issues[0]?.message ?? "PUBLIC_SITE_URL not set")
	}
	return parsed.data
}

const polarCheckoutSchema = z.object({ id: z.string().min(1), url: z.string().url() })
const polarErrorSchema = z.object({
	detail: z.array(z.object({ msg: z.string() })).optional(),
	error: z.string().optional(),
})

export const createCheckoutSession = action({
	args: {
		barbershopId: v.id("barbershops"),
		barberId: v.id("barbers"),
		serviceIds: v.array(v.id("services")),
		date: v.string(),
		startTime: v.string(),
		endTime: v.string(),
		notes: v.optional(v.string()),
	},
	handler: async (ctx, args): Promise<{ url: string; appointmentId: Id<"appointments"> }> => {
		const user = await ctx.runMutation(api.users.ensureCurrentUser, {})

		const { appointmentId, totalPrice } = await ctx.runMutation(api.appointments.create, {
			barbershopId: args.barbershopId,
			barberId: args.barberId,
			serviceIds: args.serviceIds,
			date: args.date,
			startTime: args.startTime,
			endTime: args.endTime,
			...(args.notes !== undefined ? { notes: args.notes } : {}),
		})

		let checkout: z.infer<typeof polarCheckoutSchema>
		try {
			const token = process.env["POLAR_ACCESS_TOKEN"]
			if (!token) throw new ConvexError("POLAR_ACCESS_TOKEN not set")
			const siteUrl = publicSiteUrl()
			const res = await fetch("https://api.polar.sh/v1/checkouts/", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					amount: totalPrice,
					currency: "eur",
					customer_email: user.email,
					metadata: { appointmentId },
					success_url: `${siteUrl}/booking/${appointmentId}?payment=success`,
					cancel_url: `${siteUrl}/booking/${appointmentId}?payment=canceled`,
				}),
			})
			const data: unknown = await res.json()
			if (!res.ok) {
				const error = polarErrorSchema.safeParse(data)
				const message =
					(error.success && (error.data.detail?.[0]?.msg || error.data.error)) || "Polar API error"
				throw new ConvexError(message)
			}
			// Parse Polar's external contract so payload changes fail loudly.
			checkout = polarCheckoutSchema.parse(data)

			await ctx.runMutation(internal.appointments.setPolarCheckout, {
				id: appointmentId,
				polarCheckoutId: checkout.id,
			})
		} catch (err) {
			// Free the reserved slot if checkout could not start or persist.
			await ctx.runMutation(internal.appointments.removeUnpaidOrphan, { id: appointmentId })
			throw err
		}

		return { url: checkout.url, appointmentId }
	},
})
