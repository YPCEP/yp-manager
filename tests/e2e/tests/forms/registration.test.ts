import { expect, test } from "@playwright/test";
import { confirmDialog, fillCoachFormManual, fillYPFormManual, getFieldRow, getTableRow, makeUid } from "../utils";

test.use({
    storageState: "playwright/.auth/user.json"
});

test.describe("submit registration forms", () => {
    test("YP registration submission and review", async ({ page }) => {
        const uid = makeUid();
        const firstName = `YP-${uid}-F`;
        const lastName = `YP-${uid}-L`;
        const email = `${uid}@ypcep.org`;

        await test.step("Submit YP Registration", async () => {
            await page.goto("/young-professionals-registration");

            const title = page.getByTestId("registration-form-title");
            await expect(title).toHaveText("Young Professionals Registration Form");

            await fillYPFormManual(page, { firstName, lastName, email });

            // Check for success.
            await expect(page).toHaveURL(/\/register-success$/);
            await expect(page.getByTestId("registration-success")).toBeVisible();
        });

        await test.step("Review and Reject YP", async () => {
            await page.goto("/manage/review");
            await expect(page.getByTestId("table")).toBeVisible();

            // Filter to this specific registration.
            const searchInput = page.getByTestId("table-search-input");
            await expect(searchInput).toBeVisible();
            await searchInput.fill(email);

            const row = getTableRow(page, email);
            await expect(row).toBeVisible();
            await expect(row.getByTestId("cell-Role")).toHaveText("Young Professional");

            const reviewBtn = row.getByTestId("cell-Action").getByRole("button", { name: "Review", exact: true });
            await expect(reviewBtn).toBeVisible();
            await reviewBtn.click();

            await expect(page).toHaveURL(/\/manage\/registrations\/review\/.+/);

            // The uploaded resume should be stored on the registration.
            await expect(getFieldRow(page, "Resume")).toContainText("resume.pdf");

            const rejectBtn = page.getByTestId("reject-registration-button");
            await expect(rejectBtn).toBeVisible();
            await rejectBtn.click();

            // Confirm the rejection.
            await confirmDialog(page);

            await expect(page).toHaveURL(/\/manage\/review$/);

            // Ensure it is gone from the list.
            await expect(getTableRow(page, email)).toHaveCount(0);
        });
    });

    test("Coach registration submission and review", async ({ page }) => {
        const uid = makeUid();
        const firstName = `Coach-${uid}-F`;
        const lastName = `Coach-${uid}-L`;
        const email = `${uid}@coach.org`;

        await test.step("Submit Coach Registration", async () => {
            await page.goto("/coaches-registration");

            const title = page.getByTestId("registration-form-title");
            await expect(title).toHaveText("Coaches/Mentors Registration Form");

            await fillCoachFormManual(page, { firstName, lastName, email });

            // Check for success.
            await expect(page).toHaveURL(/\/register-success$/);
            await expect(page.getByTestId("registration-success")).toBeVisible();
        });

        await test.step("Review and Reject Coach", async () => {
            await page.goto("/manage/review");
            await expect(page.getByTestId("table")).toBeVisible();

            // Filter to this specific registration.
            const searchInput = page.getByTestId("table-search-input");
            await expect(searchInput).toBeVisible();
            await searchInput.fill(email);

            const row = getTableRow(page, email);
            await expect(row).toBeVisible();
            await expect(row.getByTestId("cell-Role")).toHaveText("Coach and Mentor");

            const reviewBtn = row.getByTestId("cell-Action").getByRole("button", { name: "Review", exact: true });
            await expect(reviewBtn).toBeVisible();
            await reviewBtn.click();

            await expect(page).toHaveURL(/\/manage\/registrations\/review\/.+/);

            // The uploaded resume should be stored on the registration.
            await expect(getFieldRow(page, "Resume")).toContainText("resume.pdf");

            const rejectBtn = page.getByTestId("reject-registration-button");
            await expect(rejectBtn).toBeVisible();
            await rejectBtn.click();

            // Confirm the rejection.
            await confirmDialog(page);

            await expect(page).toHaveURL(/\/manage\/review$/);

            // Ensure it is gone from the list.
            await expect(getTableRow(page, email)).toHaveCount(0);
        });
    });
});
