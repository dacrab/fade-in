import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "convex/react"
import { Clock } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { AppointmentActions } from "#/components/AppointmentActions"
import { SkeletonRows } from "#/components/ui/Skeleton"
import { StatusDot } from "#/components/ui/StatusBadge"
import { useBusinessOutlet } from "#/hooks/useBusinessOutlet"
import { useFormatters } from "#/hooks/useFormatters"
import { todayIso } from "#/lib/format"
import { api } from "#convex/_generated/api"

export const Route = createFileRoute("/business/appointments")({ component: BusinessAppointments })

function BusinessAppointments() {
	const { t } = useTranslation()
	const f = useFormatters()
	const [selectedDate, setSelectedDate] = useState(todayIso())

	const { shop } = useBusinessOutlet()
	const appointments = useQuery(
		api.appointments.listByShop,
		shop ? { barbershopId: shop._id, ...(selectedDate ? { date: selectedDate } : {}) } : "skip",
	)
	const pending = appointments?.filter((a) => a.status === "pending") ?? []
	const confirmed = appointments?.filter((a) => a.status === "confirmed") ?? []
	const completed = appointments?.filter((a) => a.status === "completed") ?? []

	return (
		<div className="px-5 py-8 md:px-8 md:py-10">
			<h1 className="section-title mb-5">{t("business.appointments.title")}</h1>

			<div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
				<div>
					<label className="field-label" htmlFor="appointments-date">
						{t("booking.pickDate")}
					</label>
					<input
						id="appointments-date"
						type="date"
						className="input"
						value={selectedDate}
						onChange={(e) => setSelectedDate(e.target.value)}
					/>
					{selectedDate && (
						<button
							type="button"
							onClick={() => setSelectedDate("")}
							className="mt-3 muted-xs hover:text-(--gold) transition-colors w-full text-center"
						>
							{t("business.appointments.clearFilter")}
						</button>
					)}
				</div>

				<div>
					{appointments && appointments.length > 0 && (
						<div className="flex gap-4 mb-4 muted-xs">
							<span>{t("business.appointments.total", { count: appointments.length })}</span>
							{pending.length > 0 && (
								<span className="text-(--gold)">
									{t("business.appointments.pending", { count: pending.length })}
								</span>
							)}
							{confirmed.length > 0 && (
								<span className="text-(--success)">
									{t("business.appointments.confirmed", { count: confirmed.length })}
								</span>
							)}
							{completed.length > 0 && (
								<span className="text-(--text-subtle)">
									{t("business.appointments.done", { count: completed.length })}
								</span>
							)}
						</div>
					)}

					{!appointments ? (
						<div className="space-y-3">
							<SkeletonRows count={5} className="h-14 w-full" />
						</div>
					) : appointments.length === 0 ? (
						<div className="text-center py-12">
							<Clock size={24} className="mx-auto mb-2 text-(--text-subtle)" />
							<p className="muted-sm">{t("business.appointments.noAppointments")}</p>
						</div>
					) : (
						<div className="divide-y divide-(--border)">
							{appointments.map((appt) => (
								<div key={appt._id} className="flex items-center gap-4 py-3 group">
									<div className="w-16 shrink-0">
										<div className="text-sm font-mono font-medium text-(--text)">{appt.startTime}</div>
										<div className="text-[11px] font-mono text-(--text-subtle)">{appt.endTime}</div>
									</div>
									<StatusDot status={appt.status} className="w-2 h-2" />
									<div className="flex-1 min-w-0">
										<div className="main-sm truncate">{appt.notes || "—"}</div>
										<div className="subtle-xs">{f.formatPrice(appt.totalPrice)}</div>
									</div>
									<div className="flex items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
										<AppointmentActions id={appt._id} status={appt.status} />
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	)
}
