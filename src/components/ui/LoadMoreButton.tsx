import { useTranslation } from "react-i18next"
import { PAGE_SIZE } from "#/types"

type PaginationStatus = "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted"

export function LoadMoreButton({
	status,
	loadMore,
}: {
	status: PaginationStatus
	loadMore: (numItems: number) => void
}) {
	const { t } = useTranslation()
	if (status !== "CanLoadMore" && status !== "LoadingMore") return null

	return (
		<div className="mt-4 flex justify-center">
			<button
				type="button"
				onClick={() => loadMore(PAGE_SIZE)}
				disabled={status === "LoadingMore"}
				className="btn btn-secondary btn-sm"
			>
				{status === "LoadingMore" ? t("common.loading") : t("common.loadMore")}
			</button>
		</div>
	)
}
