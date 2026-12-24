import { useMutation } from "convex/react"
import { CalendarOff, Plus, X } from "lucide-react"
import type { FormEvent } from "react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { withToast } from "#/components/ui/Toast"
import { api } from "#convex/_generated/api"
import type { Doc, Id } from "#convex/_generated/dataModel"
import { definedPatch } from "#convex/lib/definedPatch"

interface BarberOption {
	_id: Id<"barbers">
	name: string
}

interface TimeOffSectionProps {
	barbershopId: Id<"barbershops">
	barberId?: Id<"barbers"> | undefined
	barbers?: readonly BarberOption[] | undefined
	rows: Doc<"timeOff">[] | undefined
}

const WHOLE_SHOP = "__shop__"

export function TimeOffSection({ barbershopId, barberId, barbers, rows }: TimeOffSectionProps) {
	const { t } = useTranslation()
	const create = useMutation(api.timeOff.create)
	const remove = useMutation(api.timeOff.remove)
	const [date, setDate] = useState("")
	const [reason, setReason] = useState("")
	const [target, setTarget] = useState(barberId ?? WHOLE_SHOP)

	const resolvedBarberId =
		barberId ?? (target === WHOLE_SHOP ? undefined : (target as Id<"barbers">))

	const submit = async (e: FormEvent) => {
		e.preventDefault()
		if (!date) return
		const { ok } = await withToast(
			() =>
				create({
					barbershopId,
					date,
					...definedPatch({
						barberId: resolvedBarberId,
						reason: reason.trim() || undefined,
					}),
				}),
			t("timeOff.added"),
			t("errors.timeOffFailed"),
		)
		if (ok) {
			setDate("")
			setReason("")
		}
	}

	const handleRemove = (id: Id<"timeOff">) =>
		withToast(() => remove({ id }), t("timeOff.removed"), t("errors.timeOffFailed"))

	const barberName = (id: Id<"barbers"> | undefined) =>
		id ? (barbers?.find((b) => b._id === id)?.name ?? t("timeOff.barber")) : undefined

	return (
		<section className="card p-5">
			<div className="mb-1 flex items-center gap-2">
				<CalendarOff size={15} className="text-(--gold)" />
				<h2 className="card-title">{t("timeOff.title")}</h2>
			</div>
			<p className="muted-xs mb-4">{t("timeOff.hint")}</p>

			<form
				onSubmit={(e) => void submit(e)}
				className="mb-5 space-y-4 rounded-(--radius) border border-(--border) p-4"
			>
				<div className="grid gap-3 sm:grid-cols-2">
					<div>
						<label className="field-label" htmlFor="timeoff-date">
							{t("timeOff.dateLabel")}
						</label>
						<input
							id="timeoff-date"
							type="date"
							className="input"
							value={date}
							onChange={(e) => setDate(e.target.value)}
							required
						/>
					</div>
					{barbers && barberId === undefined && (
						<div>
							<label className="field-label" htmlFor="timeoff-target">
								{t("timeOff.targetLabel")}
							</label>
							<select
								id="timeoff-target"
								className="input"
								value={target}
								onChange={(e) => setTarget(e.target.value)}
							>
								<option value={WHOLE_SHOP}>{t("timeOff.wholeShop")}</option>
								{barbers.map((b) => (
									<option key={b._id} value={b._id}>
										{b.name}
									</option>
								))}
							</select>
						</div>
					)}
				</div>
				<div>
					<label className="field-label" htmlFor="timeoff-reason">
						{t("timeOff.reasonLabel")}
					</label>
					<input
						id="timeoff-reason"
						className="input"
						placeholder={t("timeOff.reasonPlaceholder")}
						value={reason}
						onChange={(e) => setReason(e.target.value)}
					/>
				</div>
				<button type="submit" className="btn btn-primary btn-sm">
					<Plus size={13} />
					{t("timeOff.add")}
				</button>
			</form>

			{rows === undefined ? (
				<p className="muted-sm py-2">{t("common.loading")}</p>
			) : rows.length === 0 ? (
				<p className="muted-sm py-2">{t("timeOff.empty")}</p>
			) : (
				<div className="divide-y divide-(--border)">
					{rows.map((row) => (
						<div key={row._id} className="flex items-center gap-3 py-3">
							<span className="text-xs font-mono text-(--text-muted) w-24 shrink-0">{row.date}</span>
							<div className="flex-1 min-w-0">
								<span className="strong-sm block">
									{row.barberId === undefined ? t("timeOff.shopClosed") : barberName(row.barberId)}
								</span>
								{row.reason && <span className="subtle-xs block truncate">{row.reason}</span>}
							</div>
							<button
								type="button"
								onClick={() => void handleRemove(row._id)}
								className="p-1.5 rounded-md bg-(--error)/10 text-(--error) hover:bg-(--error)/20 transition-colors"
								title={t("common.delete")}
								aria-label={t("common.delete")}
							>
								<X size={13} />
							</button>
						</div>
					))}
				</div>
			)}
		</section>
	)
}
