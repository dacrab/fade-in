import { Star } from "lucide-react"

export function StarRating({
	rating,
	size = 16,
	onRate,
}: {
	rating: number
	size?: number
	onRate?: (rating: number) => void
}) {
	const stars = Array.from({ length: 5 }, (_, i) => (
		<Star
			// biome-ignore lint/suspicious/noArrayIndexKey: static star list, order never changes
			key={i}
			size={size}
			className={i < Math.floor(rating) ? "text-(--gold)" : "text-(--border)"}
			fill={i < Math.floor(rating) ? "currentColor" : "none"}
		/>
	))
	if (!onRate) {
		return (
			<div className="flex items-center gap-px" role="img" aria-label={`${rating} / 5`}>
				{stars}
			</div>
		)
	}
	return (
		<div className="flex items-center gap-px">
			{[1, 2, 3, 4, 5].map((n) => (
				<button
					key={n}
					type="button"
					onClick={() => onRate(n)}
					className="p-0.5 cursor-pointer"
					aria-label={`${n} / 5`}
					aria-pressed={n <= rating}
				>
					{stars[n - 1]}
				</button>
			))}
		</div>
	)
}
