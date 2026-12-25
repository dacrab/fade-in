import { ClerkProvider, useAuth as useClerkAuth, useUser } from "@clerk/tanstack-react-start"
import { ConvexReactClient, useConvexAuth, useMutation } from "convex/react"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { type ReactNode, useEffect } from "react"
import { clientEnv } from "#/lib/env"
import { api } from "#convex/_generated/api"

const { VITE_CONVEX_URL, VITE_CLERK_PUBLISHABLE_KEY } = clientEnv()
const convexClient = new ConvexReactClient(VITE_CONVEX_URL)

function SessionSync() {
	const { isLoaded, user } = useUser()
	const { isAuthenticated } = useConvexAuth()
	const ensureCurrentUser = useMutation(api.users.ensureCurrentUser)

	// Wait until Convex has received the Clerk token: calling the mutation
	// while the identity is still propagating throws "Not authenticated".
	const userId = isLoaded && isAuthenticated ? user?.id : undefined
	useEffect(() => {
		if (!userId) return
		ensureCurrentUser({}).catch(() => {
			// A sign-out or token refresh mid-flight is expected; the next auth
			// transition retries the sync.
		})
	}, [userId, ensureCurrentUser])

	return null
}

export default function AppConvexProvider({ children }: { children: ReactNode }) {
	return (
		<ClerkProvider publishableKey={VITE_CLERK_PUBLISHABLE_KEY}>
			<ConvexProviderWithClerk client={convexClient} useAuth={useClerkAuth}>
				<SessionSync />
				{children}
			</ConvexProviderWithClerk>
		</ClerkProvider>
	)
}
