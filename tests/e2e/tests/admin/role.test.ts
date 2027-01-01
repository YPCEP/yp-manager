import { expect, test } from "@playwright/test";

test.use({
    storageState: "playwright/.auth/user.json"
});

test("each role label toggles only its own checkbox", async ({ page }) => {
    // Keep all three selectors editable without creating or saving a role.
    await page.route("**/graphql", async (route) => {
        const request = route.request();
        if (request.method() !== "POST" || request.postDataJSON()?.operationName !== "AdminRoleListQuery") {
            return route.fallback();
        }
        const role = {
            __typename: "RoleData",
            id: "test-role",
            name: "Test role",
            flags: [],
            features: [],
            canReadIds: [],
            canWriteIds: [],
            matchRoles: [],
            protected: false,
            locked: false,
            count: 0
        };
        await route.fulfill({ json: { data: { roles: [role] } } });
    });

    await page.goto("/admin/roles/test-role");
    const labels = page.locator("label").filter({ hasText: /^Test role$/ });
    const boxes = page.getByRole("checkbox", { name: "Test role", exact: true });
    await expect(labels).toHaveCount(3);
    await expect(boxes).toHaveCount(3);

    for (const index of [1, 2, 0]) {
        await labels.nth(index).click();
        await expect(boxes.nth(index)).toBeChecked();
        await expect(page.getByRole("checkbox", { name: "Test role", checked: true })).toHaveCount(1);
        await labels.nth(index).click();
        await expect(boxes.nth(index)).not.toBeChecked();
    }
});
