/** Unicode-aware URL slug: keeps Greek letters, strips accents, hyphenates. */
export function slugify(str: string): string {
	return str
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, "-")
		.replace(/^-+|-+$/g, "")
}
