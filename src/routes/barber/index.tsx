import { createFileRoute, Link } from "@tanstack/react-router"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { Calendar, DollarSign, RefreshCw, Scissors } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { AppointmentActions } from "#/components/AppointmentActions"
import { TimeOffSection } from "#/components/TimeOffSection"
import { AuthGuardSkeleton, SkeletonRows } from "#/components/ui/Skeleton"
import { StatCard } from "#/components/ui/StatCard"
import { StatusDot } from "#/components/ui/StatusBadge"
import { useFormatters } from "#/hooks/useFormatters"
import { useRequireRole } from "#/hooks/useRequireRole"
import { todayIso } from "#/lib/format"
import { api } from "#convex/_generated/api"

export const Route = createFileRoute("/barber/")({ component: BarberDashboard })

type BarberRow = FunctionReturnType<typeof api.appointments.listByBarber>["appointments"][number]

function BarberDashboard() {
	const { t } = useTranslation()
	const f = useFormatters()
	const { user } = useRequireRole(["barber", "admin"])
	const [selectedDate, setSelectedDate] = useState(todayIso())

	const barber = useQuery(api.barbers.getMyBarber, user ? {} : "skip")
	const schedule = useQuery(
		api.appointments.listByBarber,
		barber ? { barberId: barber._id, date: selectedDate } : "skip",
	)
	const timeOff = useQuery(api.timeOff.listMine, barber ? {} : "skip")

	if (!user) return <AuthGuardSkeleton />

	const todayAppts = schedule?.appointments ?? []
	const nextAppt = schedule?.next

	return (
		<main className="page-main">
			<div className="page-wrap max-w-3xl py-8">
				<div className="page-head">
					<div>
						<h1 className="page-title">{t("barber.title")}</h1>
						<p className="muted-sm">{t("barber.subtitle")}</p>
					</div>
					<input
						type="date"
						className="input w-auto"
						aria-label={t("barber.schedule")}
						value={selectedDate}
						onChange={(e) => setSelectedDate(e.target.value)}
					/>
				</div>

				<div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
					<StatCard
						icon={Calendar}
						value={schedule ? todayAppts.length : "—"}
						label={t("barber.schedule")}
					/>
					<StatCard
						icon={Scissors}
						value={schedule ? schedule.completedCount : "—"}
						label={t("status.completed")}
					/>
					<StatCard
						icon={DollarSign}
						value={schedule ? f.formatPrice(schedule.earnings) : "—"}
						label={t("barber.earnings")}
					/>
				</div>

				{nextAppt && (
					<div className="card p-4 mb-4 border-l-2 border-l-(--gold)">
						<div className="text-[11px] text-(--gold) font-medium mb-1">{t("barber.nextUp")}</div>
						<div className="flex items-center gap-3">
							<span className="font-serif text-[1.35rem] font-medium tabular-nums tracking-[-0.02em] text-(--text)">
								{nextAppt.startTime}
							</span>
							<span className="muted-sm">→ {nextAppt.endTime}</span>
							<span className="ml-auto strong-sm">{f.formatPrice(nextAppt.totalPrice)}</span>
						</div>
						{nextAppt.notes && <p className="muted-xs mt-1">{nextAppt.notes}</p>}
					</div>
				)}

				<section className="card p-5">
					<h2 className="card-title">
						{t("barber.schedule")} — {f.formatDateShort(selectedDate)}
					</h2>
					{schedule === undefined ? (
						<SkeletonRows count={4} className="h-12" />
					) : todayAppts.length === 0 ? (
						<p className="muted-sm py-4 text-center">{t("barber.noAppointments")}</p>
					) : (
						<div className="divide-y divide-(--border)">
							{todayAppts.map((appt) => (
								<AppointmentRow key={appt._id} appt={appt} />
							))}
						</div>
					)}
				</section>

				{barber && (
					<div className="mt-6">
						<TimeOffSection barbershopId={barber.barbershopId} barberId={barber._id} rows={timeOff} />
					</div>
				)}
			</div>
		</main>
	)
}

function AppointmentRow({ appt }: { appt: BarberRow }) {
	const { t } = useTranslation()
	const f = useFormatters()
	const isUpcoming = appt.status === "pending" || appt.status === "confirmed"

	return (
		<div className="flex items-center gap-3 py-3 group">
			<span className="text-xs font-mono text-(--text-muted) w-20 shrink-0">
				{appt.startTime} – {appt.endTime}
			</span>
			<StatusDot status={appt.status} />
			<div className="flex-1 min-w-0">
				<span className="main-sm block truncate">{appt.shopName}</span>
				{appt.notes && <span className="subtle-xs">{appt.notes}</span>}
			</div>
			<span className="strong-sm tabular-nums">{f.formatPrice(appt.totalPrice)}</span>
			<div className="flex items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
				<AppointmentActions id={appt._id} status={appt.status} />
				{isUpcoming && (
					<Link
						to="/booking/$id"
						params={{ id: appt._id }}
						className="p-1.5 rounded-md text-(--text-muted) hover:text-(--gold) transition-colors"
						title={t("booking.reschedule")}
						aria-label={t("booking.reschedule")}
					>
						<RefreshCw size={13} />
					</Link>
				)}
			</div>
		</div>
	)
}
