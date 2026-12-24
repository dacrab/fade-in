import { useNavigate } from "@tanstack/react-router"
import { useQuery } from "convex/react"
import { useEffect } from "react"
import type { UserRole } from "#/types"
import { api } from "#convex/_generated/api"
import type { Doc } from "#convex/_generated/dataModel"
import { useAuth, type Viewer } from "./useAuth"

export function useRequireRole(
	roles: readonly UserRole[],
	allowShopOwnership = false,
): { user: Viewer | null; loading: boolean; shop: Doc<"barbershops"> | undefined } {
	const { user, loading: authLoading } = useAuth()
	const navigate = useNavigate()
	const shops = useQuery(api.barbershops.listByOwner, allowShopOwnership && user ? {} : "skip")

	const loading = authLoading || (allowShopOwnership && user !== null && shops === undefined)
	const allowed =
		user !== null && (roles.includes(user.role) || (allowShopOwnership && (shops?.length ?? 0) > 0))

	useEffect(() => {
		if (loading) return
		if (!allowed) void navigate({ to: "/" })
	}, [loading, allowed, navigate])

	return { user, loading, shop: shops?.[0] }
}
