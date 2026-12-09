import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { AppointmentStatus } from "#/types"
import { STATUS_BADGE, STATUS_DOT } from "#/types"

export function AppointmentStatusBadge({
	status,
	children,
}: {
	status: AppointmentStatus
	children?: ReactNode
}) {
	const { t } = useTranslation()
	return (
		<span className={`badge ${STATUS_BADGE[status]} w-fit`}>
			{children}
			{t(`status.${status}`)}
		</span>
	)
}

export function StatusDot({
	status,
	className = "w-1.5 h-1.5",
}: {
	status: AppointmentStatus
	className?: string
}) {
	return <span className={`${className} rounded-full shrink-0 ${STATUS_DOT[status]}`} />
}

export function PaymentStatusBadge({
	status,
	children,
}: {
	status: "paid" | "unpaid"
	children?: ReactNode
}) {
	const { t } = useTranslation()
	return (
		<span className={`badge w-fit ${status === "paid" ? "badge-green" : "badge-gold"}`}>
			{children}
			{t(`booking.${status}`)}
		</span>
	)
}
