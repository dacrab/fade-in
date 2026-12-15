type DefinedPatch<T> = {
	[K in keyof T as undefined extends T[K] ? never : K]: T[K]
} & {
	[K in keyof T as undefined extends T[K] ? K : never]?: Exclude<T[K], undefined>
}

/**
 * Drop undefined entries so partial updates and Convex args stay exact-optional clean.
 * The cast is unavoidable: TypeScript cannot correlate `Object.entries` keys back
 * to the mapped `DefinedPatch<T>` key set; the runtime filter preserves it.
 */
export function definedPatch<T extends Record<string, unknown>>(obj: T): DefinedPatch<T> {
	return Object.fromEntries(
		Object.entries(obj).filter(([, value]) => value !== undefined),
	) as DefinedPatch<T>
}
