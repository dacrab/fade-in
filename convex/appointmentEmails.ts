import { v } from "convex/values"
import { Resend } from "resend"
import { internalAction } from "./_generated/server"

const DEFAULT_FROM = "FadeIn <noreply@fadein.app>"
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

export const sendBookingEmail = internalAction({
	args: {
		kind: v.union(v.literal("confirmation"), v.literal("newRequest")),
		to: v.string(),
		customerName: v.optional(v.string()),
		shopName: v.optional(v.string()),
		barberName: v.optional(v.string()),
		date: v.string(),
		startTime: v.string(),
		endTime: v.string(),
		totalPrice: v.number(),
	},
	handler: async (_ctx, args) => {
		if (!resend) return
		const shop = args.shopName ?? "Barbershop"
		const customer = args.customerName ?? "there"
		const confirmed = args.kind === "confirmation"
		const intro = confirmed
			? `<p>Hi ${customer},</p><p>Your booking at <strong>${shop}</strong> is confirmed!</p>`
			: `<p>You have a new booking request at <strong>${shop}</strong>.</p><p><strong>Customer:</strong> ${customer}</p>`
		const html = `${intro}
			<p><strong>Barber:</strong> ${args.barberName ?? "—"}<br>
			<strong>Date:</strong> ${args.date}<br>
			<strong>Time:</strong> ${args.startTime} – ${args.endTime}<br>
			<strong>Total:</strong> €${(args.totalPrice / 100).toFixed(2)}</p>
			<p>${confirmed ? "See you there!<br>" : ""}— The FadeIn Team</p>`

		// Best-effort email: a delivery failure must not affect the booking, but
		// log it instead of swallowing it silently.
		try {
			const { error } = await resend.emails.send({
				from: process.env.RESEND_FROM ?? DEFAULT_FROM,
				to: [args.to],
				subject: `${confirmed ? "Booking Confirmed" : "New booking request"} — ${shop}`,
				html,
			})
			if (error) {
				// biome-ignore lint/suspicious/noConsole: delivery-failure logging for observability
				console.error(`Resend delivery failed (${error.name}): ${error.message}`)
			}
		} catch {
			// Best-effort email: a delivery failure must not affect the booking.
		}
	},
})
