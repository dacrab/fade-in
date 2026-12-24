import { createFileRoute, Link, Outlet } from "@tanstack/react-router"
import { BarChart3, Calendar, Check, MessageSquare, Scissors, Settings, Users } from "lucide-react"
import { useTranslation } from "react-i18next"
import DashboardNav from "#/components/DashboardNav"
import { DashSkeleton } from "#/components/ui/Skeleton"
import { BusinessProvider } from "#/hooks/useBusinessOutlet"
import { useRequireRole } from "#/hooks/useRequireRole"

export const Route = createFileRoute("/business")({ component: BusinessLayout })

const NAV_LINK_DEFS = [
	{ to: "/business", key: "overview", icon: BarChart3 },
	{ to: "/business/appointments", key: "appointments", icon: Calendar },
	{ to: "/business/services", key: "services", icon: Scissors },
	{ to: "/business/barbers", key: "barbers", icon: Users },
	{ to: "/business/reviews", key: "reviews", icon: MessageSquare },
	{ to: "/business/profile", key: "profile", icon: Settings },
] as const

function BusinessLayout() {
	const { t } = useTranslation()
	const { user, loading, shop } = useRequireRole(["owner", "admin"], true)

	if (loading || !user) {
		return (
			<div className="flex-1 px-8 py-8">
				<DashSkeleton className="mx-auto w-full max-w-4xl" />
			</div>
		)
	}

	const items = NAV_LINK_DEFS.map(({ to, key, icon }) => ({
		to,
		label: t(`business.nav.${key}`),
		icon,
	}))

	const header = (
		<div className="mb-6 px-3">
			<p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-(--text-subtle)">
				{t("nav.business")}
			</p>
			{shop ? (
				<>
					<h2 className="mt-2 truncate font-serif text-[1.25rem] font-medium tracking-[-0.02em] text-(--text)">
						{shop.name}
					</h2>
					<p className="mt-0.5 text-xs text-(--text-muted)">{shop.city}</p>
					{shop.isVerified && (
						<span className="mt-2 inline-flex items-center gap-1 rounded-(--radius-sm) border border-(--gold)/20 bg-(--gold)/8 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-(--gold)">
							<Check size={9} /> {t("common.verified")}
						</span>
					)}
				</>
			) : (
				<h2 className="mt-2 font-serif text-[1.25rem] font-medium tracking-[-0.02em] text-(--text)">
					{t("business.setupTitle")}
				</h2>
			)}
		</div>
	)

	return (
		<div className="flex flex-1 flex-col md:flex-row">
			<DashboardNav
				items={items}
				header={header}
				footer={
					shop && (
						<Link
							to="/barbershops/$slug"
							params={{ slug: shop.slug }}
							className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-(--text-muted) transition-colors hover:text-(--gold)"
						>
							{t("business.viewPublic")}
						</Link>
					)
				}
			/>
			<div className="min-w-0 flex-1 overflow-auto">
				<BusinessProvider user={user} shop={shop}>
					<Outlet />
				</BusinessProvider>
			</div>
		</div>
	)
}
