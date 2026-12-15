import * as Sentry from "@sentry/react"
import { clientEnv } from "#/lib/env"

export function initClientSentry() {
	Sentry.init({
		dsn: clientEnv().VITE_SENTRY_DSN,
		environment: import.meta.env.MODE,
	})
}
