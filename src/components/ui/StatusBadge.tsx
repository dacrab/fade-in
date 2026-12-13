import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { AppointmentStatus } from "#/types"
import type { Doc } from "../../../convex/_generated/dataModel"

type PaymentStatus = NonNullable<Doc<"appointments">["paymentStatus"]>

const STATUS_BADGE: Record<AppointmentStatus, string> = {
	pending: "badge-gold",
	confirmed: "badge-green",
	completed: "badge-gray",
	cancelled: "badge-red",
}

const STATUS_DOT: Record<AppointmentStatus, string> = {
	pending: "bg-amber-400",
	confirmed: "bg-green-500",
	completed: "bg-green-500",
	cancelled: "bg-red-400",
}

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
	status: PaymentStatus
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
