import type { ReactNode } from "react"
import { createContext, useContext } from "react"
import type { Barbershop } from "#/types"
import type { Viewer } from "./useAuth"

interface BusinessOutletContext {
	user: Viewer
	shop: Barbershop | undefined
}

const BusinessContext = createContext<BusinessOutletContext | null>(null)

export function BusinessProvider({
	user,
	shop,
	children,
}: BusinessOutletContext & { children: ReactNode }) {
	return <BusinessContext.Provider value={{ user, shop }}>{children}</BusinessContext.Provider>
}

/** Layout-provided user + shop, so business pages do not re-derive auth and shop. */
export function useBusinessOutlet(): BusinessOutletContext {
	const ctx = useContext(BusinessContext)
	if (!ctx) throw new Error("useBusinessOutlet must be used under the business layout")
	return ctx
}
