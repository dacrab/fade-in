import { defineConfig } from "@playwright/test"

const PORT = 3000
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: Boolean(process.env["CI"]),
	retries: process.env["CI"] ? 1 : 0,
	reporter: process.env["CI"] ? "line" : "list",
	use: {
		baseURL,
		trace: "on-first-retry",
		actionTimeout: 15_000,
		navigationTimeout: 60_000,
	},
	// Dev-server route compilation makes the first hit of a route slow.
	expect: { timeout: 20_000 },
	webServer: {
		command: "bun run dev",
		url: baseURL,
		reuseExistingServer: !process.env["CI"],
		timeout: 120_000,
	},
})
