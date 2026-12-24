import { createFileRoute, Outlet } from "@tanstack/react-router"
import { Building2, Calendar, ShieldCheck, Users } from "lucide-react"
import { useTranslation } from "react-i18next"
import DashboardNav from "#/components/DashboardNav"
import { AuthGuardSkeleton } from "#/components/ui/Skeleton"
import { useRequireRole } from "#/hooks/useRequireRole"

export const Route = createFileRoute("/admin")({ component: AdminLayout })

const NAV_DEFS = [
	{ to: "/admin", key: "admin.overviewTitle", icon: ShieldCheck },
	{ to: "/admin/shops", key: "admin.shops.title", icon: Building2 },
	{ to: "/admin/users", key: "admin.users.title", icon: Users },
	{ to: "/admin/appointments", key: "admin.appointments.title", icon: Calendar },
] as const

function AdminLayout() {
	const { t } = useTranslation()
	const { user } = useRequireRole(["admin"])

	if (!user) return <AuthGuardSkeleton />

	const items = NAV_DEFS.map(({ to, key, icon }) => ({ to, label: t(key), icon }))

	return (
		<div className="flex flex-1 flex-col md:flex-row">
			<DashboardNav
				items={items}
				header={
					<div className="mb-6 px-3">
						<p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-(--text-subtle)">
							{t("admin.subtitle")}
						</p>
						<h2 className="mt-2 font-serif text-[1.35rem] font-medium tracking-[-0.02em] text-(--text)">
							{t("admin.title")}
						</h2>
					</div>
				}
			/>
			<div className="min-w-0 flex-1 overflow-auto">
				<Outlet />
			</div>
		</div>
	)
}
