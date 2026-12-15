import { ClerkProvider, useAuth as useClerkAuth, useUser } from "@clerk/tanstack-react-start"
import { ConvexReactClient, useMutation } from "convex/react"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { type ReactNode, useEffect } from "react"
import { clientEnv } from "#/lib/env"
import { api } from "../../../convex/_generated/api"

const { VITE_CONVEX_URL, VITE_CLERK_PUBLISHABLE_KEY } = clientEnv()
const convexClient = new ConvexReactClient(VITE_CONVEX_URL)

function SessionSync() {
	const { isLoaded, user } = useUser()
	const ensureCurrentUser = useMutation(api.users.ensureCurrentUser)

	const userId = user?.id
	useEffect(() => {
		if (isLoaded && userId) void ensureCurrentUser({})
	}, [isLoaded, userId, ensureCurrentUser])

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
