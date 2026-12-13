import { createFileRoute, Link, Outlet } from "@tanstack/react-router"
import { useQuery } from "convex/react"
import { BarChart3, Calendar, Check, MessageSquare, Scissors, Settings, Users } from "lucide-react"
import { useTranslation } from "react-i18next"
import { DashSkeleton } from "#/components/ui/DashSkeleton"
import { BusinessProvider } from "#/hooks/useBusinessOutlet"
import { useRequireRole } from "#/hooks/useRequireRole"
import { api } from "../../convex/_generated/api"

export const Route = createFileRoute("/business")({ component: BusinessLayout })

const NAV_LINK_DEFS = [
	{ to: "/business/overview", key: "overview", icon: BarChart3 },
	{ to: "/business/appointments", key: "appointments", icon: Calendar },
	{ to: "/business/services", key: "services", icon: Scissors },
	{ to: "/business/barbers", key: "barbers", icon: Users },
	{ to: "/business/reviews", key: "reviews", icon: MessageSquare },
	{ to: "/business/profile", key: "profile", icon: Settings },
] as const

function BusinessLayout() {
	const { t } = useTranslation()
	const { user } = useRequireRole(["owner", "admin"], true)
	const shops = useQuery(api.barbershops.listByOwner, user ? {} : "skip")
	const shop = shops?.[0]
	const shopLoading = Boolean(user) && shops === undefined

	if (!user || shopLoading) {
		return (
			<div className="flex-1 px-8 py-8">
				<DashSkeleton className="mx-auto w-full max-w-4xl" />
			</div>
		)
	}

	return (
		<div className="flex flex-1 flex-col md:flex-row">
			<aside className="hidden w-64 flex-shrink-0 flex-col border-r border-(--border) px-5 py-8 md:sticky md:top-(--header-height) md:flex md:h-[calc(100vh-var(--header-height))] md:overflow-y-auto">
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

				<nav className="space-y-0.5">
					{NAV_LINK_DEFS.map(({ to, key, icon: Icon }) => (
						<Link key={to} to={to} className="side-nav-item" activeProps={{ className: "is-active" }}>
							<Icon size={15} strokeWidth={1.7} />
							{t(`business.nav.${key}`)}
						</Link>
					))}
				</nav>

				{shop && (
					<div className="mt-auto border-t border-(--border) pt-4">
						<Link
							to="/barbershops/$slug"
							params={{ slug: shop.slug }}
							className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-(--text-muted) transition-colors hover:text-(--gold)"
						>
							{t("business.viewPublic")}
						</Link>
					</div>
				)}
			</aside>

			<div className="border-b border-(--border) bg-(--bg) md:hidden">
				<nav className="flex gap-1 overflow-x-auto px-3 py-2.5">
					{NAV_LINK_DEFS.map(({ to, key, icon: Icon }) => (
						<Link key={to} to={to} className="mobile-nav-item" activeProps={{ className: "is-active" }}>
							<Icon size={13} />
							{t(`business.nav.${key}`)}
						</Link>
					))}
				</nav>
			</div>

			<div className="min-w-0 flex-1 overflow-auto">
				<BusinessProvider user={user} shop={shop}>
					<Outlet />
				</BusinessProvider>
			</div>
		</div>
	)
}
