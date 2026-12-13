import { createFileRoute, Outlet } from "@tanstack/react-router"
import { Skeleton } from "#/components/ui/Skeleton"
import { useRequireRole } from "#/hooks/useRequireRole"

export const Route = createFileRoute("/dashboard")({ component: DashboardLayout })

function DashboardLayout() {
	const { user } = useRequireRole(["customer", "admin"])

	if (!user) return <Skeleton className="h-64 m-8 rounded-(--radius-lg)" />

	return <Outlet />
}
