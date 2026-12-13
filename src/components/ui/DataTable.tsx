import {
	type ColumnDef,
	columnFilteringFeature,
	columnVisibilityFeature,
	createFilteredRowModel,
	createSortedRowModel,
	flexRender,
	globalFilteringFeature,
	type RowData,
	rowSortingFeature,
	type SortingState,
	tableFeatures,
	useTable,
} from "@tanstack/react-table"
import { ChevronDown, ChevronsUpDown, ChevronUp } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { SkeletonRows } from "./Skeleton"

// No internal pagination: callers page with Convex load-more over the full
// data set, and sorting/filtering apply to everything loaded so far.
const features = tableFeatures({
	columnFilteringFeature,
	columnVisibilityFeature,
	globalFilteringFeature,
	rowSortingFeature,
	filteredRowModel: createFilteredRowModel(),
	sortedRowModel: createSortedRowModel(),
})

export type TableFeatures = typeof features

interface DataTableProps<TData extends RowData & { _id: string }> {
	columns: ColumnDef<TableFeatures, TData>[]
	data: TData[]
	loading?: boolean
	loadingRows?: number
	emptyMessage?: string
	searchable?: boolean
	searchPlaceholder?: string
}

export function DataTable<TData extends RowData & { _id: string }>({
	columns,
	data,
	loading,
	loadingRows = 5,
	emptyMessage,
	searchable,
	searchPlaceholder,
}: DataTableProps<TData>) {
	const { t } = useTranslation()
	const [sorting, setSorting] = useState<SortingState>([])
	const [globalFilter, setGlobalFilter] = useState("")

	const table = useTable({
		data,
		columns,
		features,
		state: { sorting, globalFilter },
		onSortingChange: setSorting,
		onGlobalFilterChange: setGlobalFilter,
	})

	if (loading) {
		return (
			<div className="space-y-3">
				<SkeletonRows count={loadingRows} className="h-12" />
			</div>
		)
	}

	if (data.length === 0) {
		return (
			<div className="text-center py-12">
				<p className="muted-sm">{emptyMessage ?? t("common.noData")}</p>
			</div>
		)
	}

	return (
		<div>
			{searchable && (
				<div className="mb-4">
					<input
						className="input w-full max-w-xs"
						placeholder={searchPlaceholder ?? t("common.search")}
						aria-label={searchPlaceholder ?? t("common.search")}
						value={globalFilter}
						onChange={(e) => setGlobalFilter(e.target.value)}
					/>
				</div>
			)}
			<div className="overflow-x-auto rounded-(--radius-lg) border border-(--border)">
				<table className="w-full">
					<thead>
						{table.getHeaderGroups().map((headerGroup) => (
							<tr key={headerGroup.id} className="border-b border-(--border) bg-(--bg-input)/30">
								{headerGroup.headers.map((header) => (
									<th
										key={header.id}
										className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-(--text-subtle) select-none"
									>
										{header.isPlaceholder ? null : (
											<button
												type="button"
												className={`inline-flex items-center gap-1 ${header.column.getCanSort() ? "cursor-pointer hover:text-(--text)" : ""}`}
												onClick={header.column.getToggleSortingHandler()}
											>
												{flexRender(header.column.columnDef.header, header.getContext())}
												{{
													asc: <ChevronUp size={12} />,
													desc: <ChevronDown size={12} />,
												}[String(header.column.getIsSorted())] ??
													(header.column.getCanSort() ? (
														<ChevronsUpDown size={12} className="opacity-30" />
													) : null)}
											</button>
										)}
									</th>
								))}
							</tr>
						))}
					</thead>
					<tbody>
						{table.getRowModel().rows.map((row) => (
							<tr
								key={row.id}
								className="border-b border-(--border) last:border-0 transition-colors hover:bg-(--bg-input)/30"
							>
								{row.getVisibleCells().map((cell) => (
									<td key={cell.id} className="px-4 py-3 main-sm">
										{flexRender(cell.column.columnDef.cell, cell.getContext())}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	)
}
