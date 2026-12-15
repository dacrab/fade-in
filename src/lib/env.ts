import { z } from "zod"

const requiredString = (name: string) =>
	z.string({ error: `${name} is required` }).min(1, `${name} must not be empty`)

const requiredUrl = (name: string) =>
	requiredString(name).pipe(z.url(`${name} must be a valid URL`))

const optionalUrl = (name: string) =>
	z.preprocess(
		(value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
		z.url(`${name} must be a valid URL`).optional(),
	)

const clientEnvSchema = z.object({
	VITE_CONVEX_URL: requiredUrl("VITE_CONVEX_URL"),
	VITE_CLERK_PUBLISHABLE_KEY: requiredString("VITE_CLERK_PUBLISHABLE_KEY"),
	VITE_SENTRY_DSN: optionalUrl("VITE_SENTRY_DSN"),
})

const clerkProxyEnvSchema = z.object({
	VITE_CLERK_PUBLISHABLE_KEY: requiredString("VITE_CLERK_PUBLISHABLE_KEY"),
	CLERK_SECRET_KEY: requiredString("CLERK_SECRET_KEY"),
})

const serverSentryEnvSchema = z.object({
	SENTRY_DSN: optionalUrl("SENTRY_DSN"),
	VERCEL_ENV: z.string().optional(),
	NODE_ENV: z.string().optional(),
})

function parse<T>(schema: z.ZodType<T>, source: Record<string, unknown>): T {
	const result = schema.safeParse(source)
	if (!result.success) throw new Error(result.error.issues[0]?.message ?? "invalid environment")
	return result.data
}

export function parseClientEnv(source: Record<string, unknown>) {
	return parse(clientEnvSchema, source)
}

export function clientEnv() {
	return parseClientEnv(import.meta.env)
}

export function parseClerkProxyEnv(source: Record<string, unknown>) {
	return parse(clerkProxyEnvSchema, source)
}

export function clerkProxyEnv() {
	return parseClerkProxyEnv(process.env)
}

export function parseServerSentryEnv(source: Record<string, unknown>) {
	const env = parse(serverSentryEnvSchema, source)
	return {
		dsn: env.SENTRY_DSN,
		environment: env.VERCEL_ENV || env.NODE_ENV || "development",
	}
}

export function serverSentryEnv() {
	return parseServerSentryEnv(process.env)
}
