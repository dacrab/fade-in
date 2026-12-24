import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import {
	appointmentStatusValidator,
	paymentStatusValidator,
	serviceCategoryValidator,
	socialLinksValidator,
	userRoleValidator,
	workingHoursValidator,
} from "./validators"

export default defineSchema({
	users: defineTable({
		clerkId: v.string(),
		name: v.string(),
		email: v.string(),
		phone: v.optional(v.string()),
		role: userRoleValidator,
		favoriteShopIds: v.array(v.id("barbershops")),
	})
		.index("by_clerkId", ["clerkId"])
		.index("by_email", ["email"]),

	barbershops: defineTable({
		name: v.string(),
		slug: v.string(),
		ownerId: v.id("users"),
		description: v.optional(v.string()),
		phone: v.optional(v.string()),
		address: v.string(),
		city: v.string(),
		lat: v.optional(v.number()),
		lng: v.optional(v.number()),
		images: v.array(v.string()),
		rating: v.number(),
		reviewCount: v.number(),
		isVerified: v.boolean(),
		isActive: v.boolean(),
		workingHours: workingHoursValidator,
		socialLinks: socialLinksValidator,
	})
		.index("by_slug", ["slug"])
		.index("by_owner", ["ownerId"])
		.index("by_active_rating", ["isActive", "rating"])
		.index("by_city_active_rating", ["city", "isActive", "rating"])
		.index("by_active_verified_rating", ["isActive", "isVerified", "rating"])
		.searchIndex("search_name", {
			searchField: "name",
			filterFields: ["city", "isActive"],
		}),

	barbers: defineTable({
		barbershopId: v.id("barbershops"),
		name: v.string(),
		bio: v.optional(v.string()),
		specializations: v.array(v.string()),
		userId: v.optional(v.id("users")),
		isActive: v.boolean(),
	})
		.index("by_shop_active", ["barbershopId", "isActive"])
		.index("by_user_active", ["userId", "isActive"]),

	timeOff: defineTable({
		barbershopId: v.id("barbershops"),
		barberId: v.optional(v.id("barbers")),
		date: v.string(),
		reason: v.optional(v.string()),
		createdAt: v.number(),
	})
		.index("by_shop_date", ["barbershopId", "date"])
		.index("by_barber_date", ["barberId", "date"]),

	services: defineTable({
		barbershopId: v.id("barbershops"),
		name: v.string(),
		description: v.optional(v.string()),
		price: v.number(),
		durationMinutes: v.number(),
		category: serviceCategoryValidator,
		isActive: v.boolean(),
	}).index("by_shop_active", ["barbershopId", "isActive"]),

	appointments: defineTable({
		customerId: v.id("users"),
		barbershopId: v.id("barbershops"),
		barberId: v.id("barbers"),
		serviceIds: v.array(v.id("services")),
		date: v.string(),
		startTime: v.string(),
		endTime: v.string(),
		totalPrice: v.number(),
		status: appointmentStatusValidator,
		notes: v.optional(v.string()),
		polarCheckoutId: v.optional(v.string()),
		paymentStatus: v.optional(paymentStatusValidator),
		createdAt: v.number(),
	})
		.index("by_customer", ["customerId"])
		.index("by_shop", ["barbershopId"])
		.index("by_shop_date", ["barbershopId", "date"])
		.index("by_barber", ["barberId"])
		.index("by_barber_date", ["barberId", "date"])
		.index("by_status_createdAt", ["status", "createdAt"])
		.index("by_polar_checkout", ["polarCheckoutId"]),

	reviews: defineTable({
		customerId: v.id("users"),
		barbershopId: v.id("barbershops"),
		appointmentId: v.id("appointments"),
		rating: v.number(),
		comment: v.string(),
		ownerReply: v.optional(v.string()),
		createdAt: v.number(),
	})
		.index("by_shop", ["barbershopId"])
		.index("by_appointment", ["appointmentId"])
		.index("by_customer", ["customerId"]),
})
