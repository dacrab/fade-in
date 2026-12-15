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
	const filled = Math.floor(rating)
	const star = (i: number) => (
		<Star
			key={i}
			size={size}
			className={i < filled ? "text-(--gold)" : "text-(--border)"}
			fill={i < filled ? "currentColor" : "none"}
		/>
	)
	if (!onRate) {
		return (
			<div className="flex items-center gap-px" role="img" aria-label={`${rating} / 5`}>
				{[0, 1, 2, 3, 4].map(star)}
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
					{star(n - 1)}
				</button>
			))}
		</div>
	)
}
