import { expect, test } from "@playwright/test";
import { createYPServerSide, makeUid } from "../utils";

test.use({
    storageState: "playwright/.auth/user.json"
});

test.describe.serial("progress activity list", () => {
    let registrationId: string;

    test.beforeAll(async ({ browser }) => {
        const context = await browser.newContext({
            baseURL: process.env.URL_ROOT || "http://localhost:3000",
            storageState: "playwright/.auth/user.json"
        });
        const page = await context.newPage();

        try {
            const uid = makeUid();

            // Create a registration directly in the database. This is the activity assignee.
            registrationId = await createYPServerSide(page, {
                firstName: `ProgTest-${uid}-1`,
                lastName: "User",
                email: `prog-${uid}-1@test.org`
            });
        } finally {
            await context.close();
        }
    });

    test.beforeEach(async ({ page }) => {
        // Before each test, load the progress page for this specific registration.
        await page.goto(`/progress/${registrationId}`);

        // Wait for activities to load.
        await expect(page.getByTestId("progress-activities-header")).toBeVisible();
    });

    test("Assign activities to YP", async ({ page }) => {
        // Go to the management page to assign activities.
        await page.goto(`/manage/registrations/view/${registrationId}`);

        // Click "Log Activity" in Quick Actions.
        const logActivityBtn = page.getByTestId("log-activity-button").first();
        await expect(logActivityBtn).toBeVisible();
        await logActivityBtn.click();

        // Wait for the modal to appear.
        const modal = page.getByTestId("modal");
        await expect(modal).toBeVisible();

        const typeSelect = modal.getByTestId("activity-type-select");
        await expect(typeSelect.locator("option").nth(1)).toHaveCount(1);
        await typeSelect.selectOption({ index: 1 });
        await modal.getByTestId("assign-activity-submit-button").click();
        await expect(modal).toBeHidden();

        const toast = page.getByText("Activity saved!");
        await expect(toast).toBeVisible();

        // Wait for toast to disappear so it doesn't interfere with the next activity.
        await expect(toast).toBeHidden();

        // Assign a second activity.
        await logActivityBtn.click();
        await expect(modal).toBeVisible();

        await expect(typeSelect.locator("option").nth(1)).toHaveCount(1);
        await typeSelect.selectOption({ index: 1 });
        await modal.getByTestId("assign-activity-submit-button").click();
        await expect(toast).toBeVisible();
        await expect(modal).toBeHidden();
    });

    test("Fill partial and check incomplete.", async ({ page }) => {
        const firstCard = page.getByTestId("activity-card").first();
        const logBtn = firstCard.getByTestId("activity-log-button");
        await expect(logBtn).toBeVisible();
        await logBtn.click();

        const modal = page.getByTestId("modal");
        await expect(modal).toBeVisible();

        const inputs = modal.getByTestId("activity-field");
        const count = await inputs.count();

        // Ensure we have at least 1 field.
        expect(count, "Expected at least 1 field in the first task").toBeGreaterThan(0);

        // Fill only the first field.
        await inputs.first().fill("Partial test value");

        // Click "Save and Log Activity".
        await modal.getByTestId("save-activity-button").click();

        // It should close and show the "updated" or "logged" toast.
        await expect(modal).toBeHidden();
        await expect(page.getByText(/Activity .* successfully/)).toBeVisible();

        // Verify it still says "Incomplete".
        await expect(page.getByTestId("activity-card").first().getByTestId("badge")).toHaveText("Incomplete");
    });

    test("Fill all and check completed.", async ({ page }) => {
        const firstCard = page.getByTestId("activity-card").first();
        const logBtn = firstCard.getByTestId("activity-log-button");
        await expect(logBtn).toBeVisible();
        await logBtn.click();

        const modal = page.getByTestId("modal");
        await expect(modal).toBeVisible();

        const inputs = modal.getByTestId("activity-field");
        const count = await inputs.count();

        // Fill all fields.
        for (let i = 0; i < count; i++) {
            await inputs.nth(i).fill(`Value ${i}`);
        }

        // Click "Save and Log Activity".
        await modal.getByTestId("save-activity-button").click();

        await expect(modal).toBeHidden();
        await expect(page.getByText(/Activity .* successfully/)).toBeVisible();

        // Verify it says "Completed".
        const updatedCard = page.getByTestId("activity-card").first();
        await expect(updatedCard.getByTestId("badge")).toHaveText("Completed");

        // The Log Activity button should now say "Edit Activity".
        await expect(updatedCard.getByTestId("activity-log-button")).toHaveText("Edit Activity");
    });
});
