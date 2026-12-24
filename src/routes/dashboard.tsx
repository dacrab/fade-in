import { createFileRoute, Outlet } from "@tanstack/react-router"
import { AuthGuardSkeleton } from "#/components/ui/Skeleton"
import { useRequireRole } from "#/hooks/useRequireRole"

export const Route = createFileRoute("/dashboard")({ component: DashboardLayout })

function DashboardLayout() {
	const { user } = useRequireRole(["customer", "admin"])

	if (!user) return <AuthGuardSkeleton />

	return <Outlet />
}
