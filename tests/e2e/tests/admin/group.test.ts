import { expect, test } from "@playwright/test";
import { assignWithModal, confirmDialog, getTableRow, makeUid } from "../utils";

test.use({
    storageState: "playwright/.auth/user.json"
});

test.describe.serial("groups list, create, and manage", () => {
    let groupUrl: string;
    let groupName: string;

    test("groups create", async ({ page }) => {
        await page.goto("/admin/groups");

        const newGroupPanel = page.getByTestId("group-creator");
        await expect(newGroupPanel).toBeVisible();

        const createBtn = newGroupPanel.getByTestId("group-create-button");
        await expect(createBtn).toBeVisible();

        const nameField = newGroupPanel.getByTestId("group-name-input");
        await expect(nameField).toBeVisible();

        groupName = makeUid();
        await nameField.fill(groupName);
        await createBtn.click();

        // Follow redirect to newly created group.
        await expect(page).toHaveURL(/\/admin\/groups\/.+/);
        groupUrl = page.url();
    });

    test.describe.serial("group details", () => {
        test.describe.serial("quick actions", () => {
            test("rename group", async ({ page }) => {
                await page.goto(groupUrl);

                const quickActionsPanel = page.getByTestId("quick-actions");
                await expect(quickActionsPanel).toBeVisible();

                const updateBtn = quickActionsPanel.getByTestId("group-rename-button");
                await expect(updateBtn).toBeVisible();

                const nameField = quickActionsPanel.getByTestId("group-rename-input");
                await expect(nameField).toBeVisible();

                groupName = makeUid();
                await nameField.fill(groupName);
                await updateBtn.click();

                // Ensure new name shows.
                await expect(quickActionsPanel.getByText(groupName, { exact: true })).toBeVisible();
            });
        });

        test.describe.serial("leadership actions", () => {
            let leaderName: string;

            test("add leadership", async ({ page }) => {
                await page.goto(groupUrl);

                const leadershipPanel = page.getByTestId("leadership");
                await expect(leadershipPanel).toBeVisible();

                const addLeaderBtn = leadershipPanel.getByTestId("add-leader-button");
                await expect(addLeaderBtn).toBeVisible();
                await addLeaderBtn.click();

                leaderName = await assignWithModal(page);

                // Make sure the name shows under details.
                const leaderRow = leadershipPanel.getByTestId("leader-item").filter({ hasText: leaderName });
                await expect(leaderRow).toBeVisible();
            });

            test("remove leadership", async ({ page }) => {
                await page.goto(groupUrl);

                const leadershipPanel = page.getByTestId("leadership");
                await expect(leadershipPanel).toBeVisible();

                const leaderRow = leadershipPanel.getByTestId("leader-item").filter({ hasText: leaderName });
                await expect(leaderRow).toBeVisible();

                const removeBtn = leaderRow.getByTestId("leader-remove-button");
                await expect(removeBtn).toBeVisible();
                await removeBtn.click();

                await confirmDialog(page);

                await expect(leaderRow).toHaveCount(0);

                // Fully reload to pull data again.
                await page.reload();

                // Make sure the name no longer shows under details.
                await expect(leadershipPanel).toBeVisible();
                await expect(leadershipPanel.getByTestId("leader-item").filter({ hasText: leaderName })).toHaveCount(0);
            });
        });
    });

    // List at the end, since the testing instance starts with no existing groups.
    test("groups list", async ({ page }) => {
        await page.goto("/admin/groups");

        const searchInput = page.getByTestId("table-search-input");
        await expect(searchInput).toBeVisible();
        await searchInput.fill(groupName);

        // Find the row for this specific group.
        const row = getTableRow(page, groupName);
        await expect(row).toBeVisible();

        // Move on to detail.
        const manageBtn = row.getByTestId("cell-Action").getByRole("link", { name: "Manage", exact: true });
        await expect(manageBtn).toBeVisible();
        await manageBtn.click();

        // Make sure we are in the detail page.
        await expect(page).toHaveURL(/\/admin\/groups\/.+/);
        await expect(page.getByTestId("quick-actions")).toBeVisible();
    });
});
