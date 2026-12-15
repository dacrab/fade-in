import { clerkIssuerDomainSchema } from "./lib/env"

const parsed = clerkIssuerDomainSchema.safeParse(process.env["CLERK_JWT_ISSUER_DOMAIN"])
if (!parsed.success)
	throw new Error(parsed.error.issues[0]?.message ?? "Invalid CLERK_JWT_ISSUER_DOMAIN")

export default {
	providers: [
		{
			domain: parsed.data,
			applicationID: "convex",
		},
	],
}
