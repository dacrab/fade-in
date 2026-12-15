import { describe, expect, it } from "vitest"
import { clerkIssuerDomainSchema, publicSiteUrlSchema } from "../../convex/lib/env"
import { parsePolarWebhook } from "../../convex/lib/polarWebhook"
import { parseClerkProxyEnv, parseClientEnv, parseServerSentryEnv } from "./env"

describe("parseClientEnv", () => {
	const valid = {
		VITE_CONVEX_URL: "https://example.convex.cloud",
		VITE_CLERK_PUBLISHABLE_KEY: "pk_test_123",
	}

	it("accepts required URLs/keys and leaves optional Sentry unset", () => {
		expect(parseClientEnv(valid)).toEqual({
			VITE_CONVEX_URL: "https://example.convex.cloud",
			VITE_CLERK_PUBLISHABLE_KEY: "pk_test_123",
		})
		expect(parseClientEnv({ ...valid, VITE_SENTRY_DSN: "" }).VITE_SENTRY_DSN).toBeUndefined()
		expect(parseClientEnv({ ...valid, VITE_SENTRY_DSN: "https://a@b.ingest.sentry.io/1" })).toEqual({
			...valid,
			VITE_SENTRY_DSN: "https://a@b.ingest.sentry.io/1",
		})
	})

	it("rejects missing, empty, or malformed values", () => {
		expect(() => parseClientEnv({})).toThrow("VITE_CONVEX_URL is required")
		expect(() => parseClientEnv({ ...valid, VITE_CONVEX_URL: "not-a-url" })).toThrow(
			"VITE_CONVEX_URL must be a valid URL",
		)
		expect(() => parseClientEnv({ ...valid, VITE_CLERK_PUBLISHABLE_KEY: "" })).toThrow(
			"VITE_CLERK_PUBLISHABLE_KEY must not be empty",
		)
		expect(() => parseClientEnv({ ...valid, VITE_SENTRY_DSN: "not-a-url" })).toThrow(
			"VITE_SENTRY_DSN must be a valid URL",
		)
	})
})

describe("parseClerkProxyEnv", () => {
	it("requires the publishable key and secret", () => {
		expect(
			parseClerkProxyEnv({
				VITE_CLERK_PUBLISHABLE_KEY: "pk_test_123",
				CLERK_SECRET_KEY: "sk_test_123",
			}),
		).toEqual({ VITE_CLERK_PUBLISHABLE_KEY: "pk_test_123", CLERK_SECRET_KEY: "sk_test_123" })
		expect(() => parseClerkProxyEnv({})).toThrow("VITE_CLERK_PUBLISHABLE_KEY is required")
		expect(() => parseClerkProxyEnv({ VITE_CLERK_PUBLISHABLE_KEY: "pk" })).toThrow(
			"CLERK_SECRET_KEY is required",
		)
	})
})

describe("parseServerSentryEnv", () => {
	it("defaults the environment and rejects malformed DSNs", () => {
		expect(parseServerSentryEnv({})).toEqual({ dsn: undefined, environment: "development" })
		expect(parseServerSentryEnv({ VERCEL_ENV: "preview", NODE_ENV: "production" })).toEqual({
			dsn: undefined,
			environment: "preview",
		})
		expect(parseServerSentryEnv({ NODE_ENV: "production" }).environment).toBe("production")
		expect(() => parseServerSentryEnv({ SENTRY_DSN: "nope" })).toThrow(
			"SENTRY_DSN must be a valid URL",
		)
	})
})

describe("convex env schemas", () => {
	it("validate required URLs and surface the missing key", () => {
		expect(publicSiteUrlSchema.safeParse(undefined)).toMatchObject({
			success: false,
			error: { issues: [{ message: "PUBLIC_SITE_URL not set" }] },
		})
		expect(publicSiteUrlSchema.safeParse("nope")).toMatchObject({
			success: false,
			error: { issues: [{ message: "PUBLIC_SITE_URL must be a valid URL" }] },
		})
		expect(publicSiteUrlSchema.parse("https://example.com")).toBe("https://example.com")

		expect(clerkIssuerDomainSchema.safeParse(undefined)).toMatchObject({
			success: false,
			error: { issues: [{ message: "CLERK_JWT_ISSUER_DOMAIN is not set" }] },
		})
		expect(clerkIssuerDomainSchema.safeParse("https://clerk.example.com").success).toBe(true)
	})
})

describe("parsePolarWebhook", () => {
	it("parses valid events and ignores unknown fields", () => {
		expect(
			parsePolarWebhook(
				JSON.stringify({
					type: "checkout.updated",
					data: { id: "chk_1", status: "succeeded", extra: true },
				}),
			),
		).toEqual({ type: "checkout.updated", data: { id: "chk_1", status: "succeeded" } })
		expect(parsePolarWebhook("{}")).toEqual({})
	})

	it("returns null for invalid JSON or unexpected shapes", () => {
		expect(parsePolarWebhook("not json")).toBeNull()
		expect(parsePolarWebhook("null")).toBeNull()
		expect(parsePolarWebhook("[]")).toBeNull()
		expect(parsePolarWebhook(JSON.stringify({ type: 1 }))).toBeNull()
		expect(parsePolarWebhook(JSON.stringify({ data: { id: 5 } }))).toBeNull()
	})
})
