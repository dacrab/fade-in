import { Link } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

type NavLink = {
	to: NonNullable<ComponentProps<typeof Link>["to"]>
	label: string
	icon: LucideIcon
}

interface DashboardNavProps {
	items: readonly NavLink[]
	header: ReactNode
	footer?: ReactNode
}

/** Shared sidebar + mobile tab bar for the business and admin dashboards. */
export default function DashboardNav({ items, header, footer }: DashboardNavProps) {
	return (
		<>
			<div className="border-b border-(--border) md:hidden">
				<nav className="flex gap-1 overflow-x-auto px-3 py-2.5">
					{items.map(({ to, label, icon: Icon }) => (
						<Link key={to} to={to} className="mobile-nav-item" activeProps={{ className: "is-active" }}>
							<Icon size={13} />
							{label}
						</Link>
					))}
				</nav>
			</div>

			<aside className="hidden w-64 flex-shrink-0 flex-col border-r border-(--border) px-5 py-8 md:sticky md:top-(--header-height) md:flex md:h-[calc(100vh-var(--header-height))] md:overflow-y-auto">
				{header}
				<nav className="space-y-0.5">
					{items.map(({ to, label, icon: Icon }) => (
						<Link key={to} to={to} className="side-nav-item" activeProps={{ className: "is-active" }}>
							<Icon size={15} strokeWidth={1.7} />
							{label}
						</Link>
					))}
				</nav>
				{footer && <div className="mt-auto border-t border-(--border) pt-4">{footer}</div>}
			</aside>
		</>
	)
}
