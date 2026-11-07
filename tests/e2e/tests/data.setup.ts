import { expect, test as setup } from "@playwright/test";

const authFile = "playwright/.auth/user.json";

setup.use({
    storageState: authFile
});

setup.describe.serial("data setup", () => {
    setup("hide privacy banner", async ({ page }) => {
        await page.goto("/dashboard");

        const banner = page.getByTestId("privacy-banner");
        await expect(banner).toBeVisible();

        const noButton = banner.getByTestId("privacy-banner-no-button");
        await expect(noButton).toBeVisible();

        await noButton.click();
        await expect(banner).toBeHidden();

        // Share the updated state (including the banner preference) with the test projects.
        await page.context().storageState({ path: authFile });
    });
});
