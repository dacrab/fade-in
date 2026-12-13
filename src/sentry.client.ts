import * as Sentry from "@sentry/react"

export function initClientSentry() {
	Sentry.init({
		dsn: import.meta.env.VITE_SENTRY_DSN,
		environment: import.meta.env.MODE,
	})
}
