import { sentryVitePlugin } from "@sentry/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { nitro } from "nitro/vite"
import { defineConfig } from "vitest/config"

const isTest = process.env["NODE_ENV"] === "test" || Boolean(process.env["VITEST"])

export default defineConfig(({ command }) => ({
	resolve: {
		tsconfigPaths: true,
	},
	plugins: [
		// Skip SSR and devtools plugins in test environment. The devtools UI is
		// only useful while serving, so leave it out of production builds.
		...(isTest ? [] : [tanstackStart(), nitro()]),
		...(isTest || command !== "serve" ? [] : [devtools()]),
		tailwindcss(),
		viteReact(),
		...(isTest
			? []
			: [
					sentryVitePlugin({
						...(process.env["SENTRY_ORG"] ? { org: process.env["SENTRY_ORG"] } : {}),
						...(process.env["SENTRY_PROJECT"] ? { project: process.env["SENTRY_PROJECT"] } : {}),
						...(process.env["SENTRY_AUTH_TOKEN"] ? { authToken: process.env["SENTRY_AUTH_TOKEN"] } : {}),
						telemetry: false,
						sourcemaps: { filesToDeleteAfterUpload: ["./dist/**/*.map"] },
					}),
				]),
	],
	ssr: {
		external: ["react", "react-dom"],
	},
	build: {
		sourcemap: true,
	},
	test: {
		environment: "node",
		globals: true,
		include: ["src/**/*.{test,spec}.{ts,tsx}"],
	},
}))
