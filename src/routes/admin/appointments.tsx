import { createFileRoute } from "@tanstack/react-router"
import type { ColumnDef } from "@tanstack/react-table"
import { usePaginatedQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { Calendar, Euro, Scissors, Store, User } from "lucide-react"
import { useTranslation } from "react-i18next"
import { DataTable, type TableFeatures } from "#/components/ui/DataTable"
import { LoadMoreButton } from "#/components/ui/LoadMoreButton"
import { AppointmentStatusBadge, PaymentStatusBadge } from "#/components/ui/StatusBadge"
import { useFormatters } from "#/hooks/useFormatters"
import { PAGE_SIZE } from "#/types"
import { api } from "../../../convex/_generated/api"

type AppointmentRow = FunctionReturnType<typeof api.appointments.listAllWithDetails>["page"][number]

export const Route = createFileRoute("/admin/appointments")({ component: AdminAppointments })

function AdminAppointments() {
	const { t } = useTranslation()
	const f = useFormatters()

	const {
		results: data,
		status,
		loadMore,
	} = usePaginatedQuery(api.appointments.listAllWithDetails, {}, { initialNumItems: PAGE_SIZE })

	const columns: ColumnDef<TableFeatures, AppointmentRow>[] = [
		{
			header: t("admin.appointments.colCustomer"),
			accessorFn: (row) => row.customerName,
			cell: ({ row }) => (
				<div className="flex items-center gap-2 min-w-0">
					<User size={13} className="text-(--text-subtle) shrink-0" />
					<span className="main-sm truncate">{row.original.customerName}</span>
				</div>
			),
		},
		{
			header: t("admin.appointments.colShop"),
			accessorFn: (row) => row.shopName,
			cell: ({ row }) => (
				<div className="flex items-center gap-2 min-w-0">
					<Store size={13} className="text-(--text-subtle) shrink-0" />
					<span className="muted-sm truncate">{row.original.shopName}</span>
				</div>
			),
		},
		{
			header: t("admin.appointments.colBarber"),
			accessorFn: (row) => row.barberName,
			cell: ({ row }) => (
				<div className="flex items-center gap-2 min-w-0">
					<Scissors size={13} className="text-(--text-subtle) shrink-0" />
					<span className="muted-sm truncate">{row.original.barberName}</span>
				</div>
			),
		},
		{
			header: t("admin.appointments.colDate"),
			accessorKey: "date",
			enableSorting: true,
			cell: ({ row }) => (
				<div className="flex items-center gap-2">
					<Calendar size={13} className="text-(--text-subtle) shrink-0" />
					<span className="main-sm">{row.original.date}</span>
					<span className="subtle-xs">
						{row.original.startTime} – {row.original.endTime}
					</span>
				</div>
			),
		},
		{
			header: t("admin.appointments.colStatus"),
			accessorKey: "status",
			enableSorting: true,
			cell: ({ row }) => <AppointmentStatusBadge status={row.original.status} />,
		},
		{
			header: t("admin.appointments.colPayment"),
			accessorKey: "paymentStatus",
			cell: ({ row }) =>
				row.original.paymentStatus ? (
					<PaymentStatusBadge status={row.original.paymentStatus} />
				) : (
					<span className="subtle-xs">—</span>
				),
		},
		{
			header: t("admin.appointments.colPrice"),
			accessorKey: "totalPrice",
			enableSorting: true,
			cell: ({ row }) => (
				<div className="flex items-center gap-1">
					<Euro size={13} className="text-(--text-subtle)" />
					<span className="strong-sm">{f.formatPrice(row.original.totalPrice)}</span>
				</div>
			),
		},
	]

	return (
		<main className="page-main">
			<div className="page-wrap max-w-6xl">
				<h1 className="page-title mb-6">{t("admin.appointments.title")}</h1>

				{status === "LoadingFirstPage" ? (
					<DataTable columns={columns} data={[]} loading loadingRows={6} />
				) : data.length === 0 ? (
					<div className="empty-state">
						<Calendar size={36} className="mx-auto mb-3 opacity-30" />
						<p className="text-sm">{t("admin.appointments.noAppointments")}</p>
					</div>
				) : (
					<>
						<DataTable
							columns={columns}
							data={data}
							searchable
							searchPlaceholder={t("admin.appointments.colCustomer")}
						/>
						<LoadMoreButton status={status} loadMore={loadMore} />
					</>
				)}
			</div>
		</main>
	)
}
