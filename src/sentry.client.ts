import * as Sentry from "@sentry/react"
import { clientEnv } from "#/lib/env"

declare const __SENTRY_ENVIRONMENT__: string

export function initClientSentry() {
	Sentry.init({
		dsn: clientEnv().VITE_SENTRY_DSN,
		environment: __SENTRY_ENVIRONMENT__,
		tracesSampleRate: 0.1,
	})
}
