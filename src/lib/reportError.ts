export function reportError(error: unknown, context?: Record<string, unknown>) {
	void import("@sentry/react")
		.then((Sentry) => {
			Sentry.captureException(error, context ? { extra: context } : undefined)
		})
		.catch(() => {})
}
