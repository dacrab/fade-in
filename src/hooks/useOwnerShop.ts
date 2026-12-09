import { useQuery } from "convex/react"
import { api } from "../../convex/_generated/api"

/** The signed-in user's shop, skipped until auth has loaded. The app supports
 * one shop per owner, so only the first is returned. */
export function useOwnerShop(enabled: boolean) {
	const shops = useQuery(api.barbershops.listByOwner, enabled ? {} : "skip")
	return { shop: shops?.[0], isLoading: enabled && shops === undefined }
}
