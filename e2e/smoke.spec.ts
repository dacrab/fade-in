import { expect, test, type Page } from "@playwright/test"

declare global {
	interface Window {
		Clerk?: { loaded?: boolean }
	}
}

const SHOP_CARD = ".shop-grid a[href^='/barbershops/']"

/** React attaches its fiber once the page has hydrated, so interactions are safe after this. */
async function waitForHydration(page: Page, selector: string) {
	await page.waitForFunction(
		(sel) => {
			const el = document.querySelector(sel)
			if (!el) return false
			return Object.keys(el).some((key) => key.startsWith("__react"))
		},
		selector,
		{ timeout: 30_000 },
	)
}

test("home renders the hero and main navigation", async ({ page }) => {
	await page.goto("/")
	await expect(page).toHaveTitle(/FadeIn/)
	await expect(page.locator("h1").first()).toBeVisible()
	await expect(page.getByRole("link", { name: "Barbershops" }).first()).toBeVisible()
})

test("search sends the query to the listing URL", async ({ page }) => {
	await page.goto("/")
	await waitForHydration(page, "#home-search")
	await page.fill("#home-search", "cut")
	await page.fill("#home-city", "Athens")
	await page.locator("form.search-bar button[type=submit]").click()
	await expect(page).toHaveURL(/\/barbershops\/listing\?.*q=cut/)
	await expect(page).toHaveURL(/city=Athens/)
	await expect(page.getByRole("heading", { name: "Find a barbershop" })).toBeVisible()
})

test("listing can switch between list and map views", async ({ page }) => {
	await page.goto("/barbershops/listing")
	await waitForHydration(page, "form")
	await page.getByRole("button", { name: "Map", exact: true }).click()
	await expect(page.locator(".leaflet-container")).toBeVisible()
	await page.getByRole("button", { name: "List", exact: true }).click()
	await expect(page.getByRole("button", { name: "Map", exact: true })).toBeVisible()
})

test("login shows an error toast for unknown credentials", async ({ page }) => {
	await page.goto("/login")
	await page.waitForFunction(() => Boolean(window.Clerk?.loaded))
	await waitForHydration(page, "#login-email")
	await page.fill("#login-email", "nobody@example.com")
	await page.fill("#login-password", "wrong-password-123")
	await page.locator("form button[type=submit]").click()
	await expect(page.locator(".toast-container > div").first()).toBeVisible()
})

for (const path of ["/dashboard", "/business", "/admin", "/barber"]) {
	test(`signed-out visitors are redirected away from ${path}`, async ({ page }) => {
		await page.goto(path)
		await expect(page).toHaveURL("/")
	})
}

test("mobile navigation drawer opens", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto("/")
	await waitForHydration(page, "header")
	await page.getByRole("button", { name: "Open menu" }).click()
	await expect(page.locator("a[href='/barbershops/listing']").last()).toBeVisible()
})

test("shop page renders and the booking dialog walks through all steps", async ({ page }) => {
	await page.goto("/barbershops/listing")
	await expect(page.getByRole("heading", { name: "Find a barbershop" })).toBeVisible()
	await page
		.waitForFunction(
			() =>
				document.querySelector(".shop-grid a[href^='/barbershops/']") !== null ||
				document.body.innerText.includes("No barbershops found"),
			null,
			{ timeout: 20_000 },
		)
		.catch(() => {})
	const card = page.locator(SHOP_CARD).first()
	if ((await card.count()) === 0) {
		test.skip(true, "no barbershops in this deployment")
		return
	}

	await card.click()
	await expect(page).toHaveURL(/\/barbershops\/[a-z0-9-]+$/)
	await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Find a barbershop")

	await waitForHydration(page, "h1")
	await page.getByRole("button", { name: "Book now", exact: true }).first().click()
	const dialog = page.getByRole("dialog")
	await expect(dialog).toBeVisible()

	// service → barber → date & slot → confirm
	await dialog.locator("button:has-text('€')").first().click()
	await dialog.getByRole("button", { name: "Next" }).click()
	await dialog.locator("button", { hasText: "Any available barber" }).click()
	await dialog.getByRole("button", { name: "Next" }).click()
	const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
	await page.fill("#booking-date", tomorrow)
	await expect(dialog.locator(".grid-cols-4 button").first()).toBeVisible()
	await dialog.locator(".grid-cols-4 button").first().click()
	await dialog.getByRole("button", { name: "Next" }).click()
	await expect(dialog).toContainText("Total")

	// Signed out: confirming must ask for sign-in instead of booking.
	await dialog.getByRole("button", { name: "Confirm booking" }).click()
	await expect(page.locator(".toast-container")).toContainText("Please sign in to book.")
})
