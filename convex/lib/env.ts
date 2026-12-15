import { z } from "zod"

export const clerkIssuerDomainSchema = z
	.string({ error: "CLERK_JWT_ISSUER_DOMAIN is not set" })
	.pipe(z.url("CLERK_JWT_ISSUER_DOMAIN must be a valid URL"))

export const publicSiteUrlSchema = z
	.string({ error: "PUBLIC_SITE_URL not set" })
	.pipe(z.url("PUBLIC_SITE_URL must be a valid URL"))
