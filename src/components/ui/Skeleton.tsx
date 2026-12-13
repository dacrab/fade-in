const SKELETON_BASE = "animate-pulse bg-(--bg-input)"
const SKELETON = `${SKELETON_BASE} rounded-lg`

export function Skeleton({ className }: { className?: string }) {
	return <div className={className ? `${SKELETON} ${className}` : SKELETON} />
}

export function SkeletonRows({ count, className }: { count: number; className?: string }) {
	return (
		<>
			{Array.from({ length: count }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
				<Skeleton key={i} className={className ? `w-full ${className}` : "w-full"} />
			))}
		</>
	)
}

export function ShopCardSkeletons({ count }: { count: number }) {
	return (
		<>
			{Array.from({ length: count }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
				<ShopCardSkeleton key={i} />
			))}
		</>
	)
}

function ShopCardSkeleton() {
	return (
		<div className="overflow-hidden rounded-(--radius-lg) border border-(--border) bg-(--bg-card)">
			<div className={`${SKELETON_BASE} aspect-[4/3] w-full`} />
			<div className="space-y-3 p-5">
				<div className={`${SKELETON} h-5 w-3/4`} />
				<div className={`${SKELETON} h-4 w-1/2`} />
				<div className="flex items-center justify-between border-t border-(--border) pt-4">
					<div className={`${SKELETON} h-3 w-12`} />
					<div className={`${SKELETON} h-3 w-16`} />
				</div>
			</div>
		</div>
	)
}
