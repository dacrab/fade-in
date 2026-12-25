import { useMutation } from "convex/react"
import { Check, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { AppointmentStatus } from "#/types"
import { api } from "#convex/_generated/api"
import type { Id } from "#convex/_generated/dataModel"
import { withToast } from "./ui/Toast"

/** Confirm/cancel/complete controls shared by the owner, barber and admin lists. */
export function AppointmentActions({
	id,
	status,
}: {
	id: Id<"appointments">
	status: AppointmentStatus
}) {
	const { t } = useTranslation()
	const updateStatus = useMutation(api.appointments.updateStatus)

	const handleStatus = (next: AppointmentStatus) =>
		withToast(
			() => updateStatus({ id, status: next }),
			t(`status.${next}`),
			t("errors.updateStatusFailed"),
		)

	return (
		<>
			{status === "pending" && (
				<>
					<button
						type="button"
						onClick={() => void handleStatus("confirmed")}
						className="p-1.5 rounded-md bg-(--success)/10 text-(--success) hover:bg-(--success)/20 transition-colors"
						title={t("business.appointments.confirm")}
						aria-label={t("business.appointments.confirm")}
					>
						<Check size={13} />
					</button>
					<button
						type="button"
						onClick={() => void handleStatus("cancelled")}
						className="p-1.5 rounded-md bg-(--error)/10 text-(--error) hover:bg-(--error)/20 transition-colors"
						title={t("business.appointments.cancel")}
						aria-label={t("business.appointments.cancel")}
					>
						<X size={13} />
					</button>
				</>
			)}
			{status === "confirmed" && (
				<button
					type="button"
					onClick={() => void handleStatus("completed")}
					className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-(--border) text-(--text-muted) hover:border-(--gold) hover:text-(--gold) transition-colors"
				>
					{t("business.appointments.complete")}
				</button>
			)}
		</>
	)
}
