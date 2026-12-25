import * as Sentry from "@sentry/node"
import { serverSentryEnv } from "#/lib/env"

export function initServerSentry() {
	Sentry.init({ ...serverSentryEnv(), tracesSampleRate: 0.1 })
}
