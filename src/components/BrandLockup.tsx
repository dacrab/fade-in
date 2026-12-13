/**
 * Brand mark plus the "FadeIn" wordmark. Shared by the header, footer, and
 * auth screen so the lockup is only defined once. The mark is an "F" whose
 * stem tapers away like a clipper fade, mirroring the favicon.
 */
export default function BrandLockup({
	size = 32,
	className = "gap-2.5",
	markClassName,
	wordmarkClassName,
	accentClassName = "text-(--gold)",
}: {
	size?: number
	className?: string
	markClassName?: string
	wordmarkClassName?: string
	accentClassName?: string
}) {
	return (
		<span className={`inline-flex items-center ${className}`}>
			<svg
				viewBox="0 0 64 64"
				width={size}
				height={size}
				fill="none"
				aria-hidden="true"
				className={markClassName}
			>
				<rect width="64" height="64" rx="14" fill="var(--gold)" />
				<path d="M18.5 14.5H47V21.5H25.5V27.5H40.5V34.5H25.5L21.5 49.5H18.5V14.5Z" fill="#FFFAF5" />
			</svg>
			<span
				className={`font-serif font-medium leading-none tracking-[-0.03em] ${wordmarkClassName ?? ""}`}
			>
				Fade<span className={`italic ${accentClassName}`}>In</span>
			</span>
		</span>
	)
}
