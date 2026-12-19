import { expect, test } from "@playwright/test";

// These tests run with the stored authentication state, so the browser already
// carries the session cookie.
test("redirects authenticated visitors from the landing page to the dashboard", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/dashboard$/);
});
