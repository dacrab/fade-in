interface ResponsiveImageProps {
	name: string
	alt: string
	sizes: string
	className: string
	width: number
	height: number
	loading?: "eager" | "lazy"
	fetchPriority?: "high" | "low" | "auto"
}

/**
 * Picture element for the pre-generated `public/images/<name>-{600,1000}.webp`
 * variants with the original jpg as fallback.
 */
export default function ResponsiveImage({
	name,
	alt,
	sizes,
	className,
	width,
	height,
	loading,
	fetchPriority,
}: ResponsiveImageProps) {
	const base = `/images/${name}`
	return (
		<picture className="contents">
			<source
				type="image/webp"
				srcSet={`${base}-600.webp 600w, ${base}-1000.webp 1000w`}
				sizes={sizes}
			/>
			<img
				src={`${base}.jpg`}
				alt={alt}
				className={className}
				width={width}
				height={height}
				loading={loading}
				fetchPriority={fetchPriority}
				decoding="async"
			/>
		</picture>
	)
}
