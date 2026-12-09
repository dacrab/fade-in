import { StartClient } from "@tanstack/react-start/client"
import { StrictMode, startTransition } from "react"
import { hydrateRoot } from "react-dom/client"

// Deferred so the SDK stays out of the entry chunk.
void import("./sentry.client").then(({ initClientSentry }) => initClientSentry())

startTransition(() => {
	hydrateRoot(
		document,
		<StrictMode>
			<StartClient />
		</StrictMode>,
	)
})
