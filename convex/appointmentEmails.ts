import { v } from "convex/values"
import { Resend } from "resend"
import { internalAction } from "./_generated/server"
import { escapeHtml } from "./lib/escapeHtml"

const DEFAULT_FROM = "FadeIn <noreply@fadein.app>"
const resendApiKey = process.env["RESEND_API_KEY"]
const resend = resendApiKey ? new Resend(resendApiKey) : null

export const sendBookingEmail = internalAction({
	args: {
		kind: v.union(
			v.literal("confirmation"),
			v.literal("newRequest"),
			v.literal("cancelled"),
			v.literal("cancelledByCustomer"),
		),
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
		const shop = escapeHtml(args.shopName ?? "Barbershop")
		const customer = escapeHtml(args.customerName ?? "there")
		const introByKind = {
			confirmation: `<p>Hi ${customer},</p><p>Your booking at <strong>${shop}</strong> is confirmed!</p>`,
			newRequest: `<p>You have a new booking request at <strong>${shop}</strong>.</p><p><strong>Customer:</strong> ${customer}</p>`,
			cancelled: `<p>Hi ${customer},</p><p>Your booking at <strong>${shop}</strong> has been cancelled.</p>`,
			cancelledByCustomer: `<p>A booking at <strong>${shop}</strong> was cancelled by the customer.</p><p><strong>Customer:</strong> ${customer}</p>`,
		}
		const subjectByKind = {
			confirmation: "Booking Confirmed",
			newRequest: "New booking request",
			cancelled: "Booking Cancelled",
			cancelledByCustomer: "Booking cancelled by customer",
		}
		const intro = introByKind[args.kind]
		const html = `${intro}
			<p><strong>Barber:</strong> ${escapeHtml(args.barberName ?? "—")}<br>
			<strong>Date:</strong> ${escapeHtml(args.date)}<br>
			<strong>Time:</strong> ${escapeHtml(args.startTime)} – ${escapeHtml(args.endTime)}<br>
			<strong>Total:</strong> €${(args.totalPrice / 100).toFixed(2)}</p>
			<p>${args.kind === "confirmation" ? "See you there!<br>" : ""}— The FadeIn Team</p>`

		// Best-effort: log delivery failures without failing the booking.
		try {
			const { error } = await resend.emails.send({
				from: process.env["RESEND_FROM"] ?? DEFAULT_FROM,
				to: [args.to],
				subject: `${subjectByKind[args.kind]} — ${shop}`,
				html,
			})
			if (error) {
				// biome-ignore lint/suspicious/noConsole: delivery-failure logging for observability
				console.error(`Resend delivery failed (${error.name}): ${error.message}`)
			}
		} catch {
			// Best-effort only.
		}
	},
})
