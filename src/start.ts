import { clerkFrontendApiProxy, matchProxyPath } from "@clerk/backend/proxy"
import { clerkMiddleware } from "@clerk/tanstack-react-start/server"
import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start"
import { clerkProxyEnv } from "#/lib/env"

/** Forward Clerk Frontend API under `/__clerk` from our own origin. */
const PROXY_PATH = "/__clerk"

const clerkProxy = createMiddleware().server(({ request, next }) => {
	if (!matchProxyPath(request, { proxyPath: PROXY_PATH })) return next()

	const { VITE_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY } = clerkProxyEnv()
	return clerkFrontendApiProxy(request, {
		proxyPath: PROXY_PATH,
		publishableKey: VITE_CLERK_PUBLISHABLE_KEY,
		secretKey: CLERK_SECRET_KEY,
	})
})

/** Defining `src/start.ts` opts out of automatic middleware, so register CSRF explicitly. */
export const startInstance = createStart(() => ({
	requestMiddleware: [
		clerkProxy,
		// Page navigations arrive as cross-site/none, so scope CSRF to server functions.
		createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" }),
		clerkMiddleware(),
	],
}))
