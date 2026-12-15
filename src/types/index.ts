import type { SystemTableNames } from "convex/server"
import type { Doc, Id, TableNames } from "../../convex/_generated/dataModel"

const ID_RE = /^[a-z0-9]{32}$/

/** Validate an untrusted route param as a Convex document ID. */
export function parseId<T extends TableNames | SystemTableNames>(id: string): Id<T> | null {
	return ID_RE.test(id) ? (id as Id<T>) : null
}

export type UserRole = Doc<"users">["role"]

export function parseUserRole(role: string | null | undefined): UserRole {
	if (role === "customer" || role === "owner" || role === "barber" || role === "admin") return role
	return "customer"
}

export const PAGE_SIZE = 50

export type Barbershop = Doc<"barbershops">
export type AppointmentStatus = Doc<"appointments">["status"]
