import { expect, test } from "@playwright/test";
import { assignWithModal, confirmDialog, createYPServerSide, getFieldRow, makeUid } from "../utils";

test.use({
    storageState: "playwright/.auth/user.json"
});

test.describe("yp management flow", () => {
    test("listing and details management", async ({ page }) => {
        const uid = makeUid();
        const firstName = `TestManage-${uid}`;
        const lastName = "ManageLast";
        const email = `manage-${uid}@test.org`;

        // Create a new unique registration to manage.
        await test.step("Setup: Create Registration", async () => {
            await createYPServerSide(page, { firstName, lastName, email });

            // Creates and redirects to details view.
            await expect(page).toHaveURL(/\/manage\/registrations\/view\/.+/);
            await expect(getFieldRow(page, "First Name")).toContainText(firstName);
        });

        await test.step("Manage Comments", async () => {
            const commentBox = page.getByTestId("comments-container");
            await expect(commentBox).toBeVisible();

            const commentInput = commentBox.getByTestId("comment-input");
            await expect(commentInput).toBeVisible();

            const sendBtn = commentBox.getByTestId("comment-submit-button");
            await expect(sendBtn).toBeVisible();

            // Ensure it starts empty.
            await expect(commentBox.getByTestId("no-comments-message")).toBeVisible();

            // Actually leave a comment.
            const commentUid = makeUid();
            const commentText = `Test Comment ${commentUid}`;
            await commentInput.fill(commentText);
            await sendBtn.click();

            // Check comments.
            const comment = commentBox.getByTestId("comment-item").filter({ hasText: commentText });
            await expect(comment).toBeVisible();
            await expect(comment.getByTestId("comment-content")).toHaveText(commentText);

            // Delete the comment.
            const deleteBtn = comment.getByTestId("comment-delete-button");
            await expect(deleteBtn).toBeVisible();
            await deleteBtn.click();

            // Confirm the deletion.
            await confirmDialog(page);

            // Ensure it has been deleted.
            await expect(commentBox.getByTestId("comment-item").filter({ hasText: commentText })).toHaveCount(0);
            await expect(commentBox.getByTestId("no-comments-message")).toBeVisible();
        });

        await test.step("Quick Actions", async () => {
            // Quick actions text.
            await expect(page.getByRole("heading", { name: "Quick Actions" })).toBeVisible();

            // Mentors.
            const assignPersonBtn = page.getByTestId("assign-person-button");
            await expect(assignPersonBtn).toBeVisible();
            await assignPersonBtn.click();

            const selectedMentorName = await assignWithModal(page);

            const assignmentInfo = page.getByTestId("assignments-container");
            await expect(assignmentInfo).toBeVisible();

            // Make sure the selected name now shows.
            const assignmentRow = assignmentInfo.getByTestId("assignment-row").filter({ hasText: selectedMentorName });
            await expect(assignmentRow).toBeVisible();

            // Find delete button.
            const deleteBtn = assignmentRow.getByTestId("assignment-remove-button");
            await expect(deleteBtn).toBeVisible();
            await deleteBtn.click();

            // Confirm the deletion.
            await confirmDialog(page);

            await expect(
                assignmentInfo.getByTestId("assignment-row").filter({ hasText: selectedMentorName })
            ).toHaveCount(0);
        });

        await test.step("Edit Fields", async () => {
            const row = getFieldRow(page, "First Name");
            await expect(row).toBeVisible();

            const editBtn = row.getByTestId("kv-field-edit-button");
            await expect(editBtn).toBeVisible();

            const fieldInput = row.getByTestId("kv-field-input");
            await expect(fieldInput).toBeHidden(); // Should not start in edit mode.

            const saveBtn = row.getByTestId("kv-field-save-button");
            await expect(saveBtn).toBeHidden();

            await editBtn.click();

            await expect(fieldInput).toBeVisible();
            await expect(saveBtn).toBeVisible();

            const oldValue = await fieldInput.inputValue();

            const newValue = `First-${makeUid()}`;
            await fieldInput.fill(newValue);

            await saveBtn.click();

            // These should be hidden again.
            await expect(fieldInput).toBeHidden();
            await expect(saveBtn).toBeHidden();

            // Wait for the server round-trip to be reflected before reloading, otherwise the
            // reload can race the mutation and read the old value back.
            await expect(row).toContainText(newValue);

            await page.reload();

            const reloadedRow = getFieldRow(page, "First Name");
            await expect(reloadedRow).toBeVisible();
            await expect(reloadedRow).toContainText(newValue);
            await expect(reloadedRow).not.toContainText(oldValue);
        });

        await test.step("Warn before discarding unsaved edits", async () => {
            const firstNameRow = getFieldRow(page, "First Name");
            const lastNameRow = getFieldRow(page, "Last Name");
            const dialog = page.getByTestId("confirm-dialog");

            // Start editing First Name and leave the change unsaved.
            await firstNameRow.getByTestId("kv-field-edit-button").click();
            const firstNameInput = firstNameRow.getByTestId("kv-field-input");
            await expect(firstNameInput).toBeVisible();

            const unsavedValue = `Unsaved-${makeUid()}`;
            await firstNameInput.fill(unsavedValue);

            // Editing another field should prompt instead of silently discarding the edit.
            await lastNameRow.getByTestId("kv-field-edit-button").click();
            await expect(dialog).toBeVisible();

            // Keeping editing preserves the in-progress value.
            await dialog.getByRole("button", { name: "Keep editing" }).click();
            await expect(dialog).toBeHidden();
            await expect(firstNameInput).toBeVisible();
            await expect(firstNameInput).toHaveValue(unsavedValue);

            // Discarding switches to the other field and drops the edit.
            await lastNameRow.getByTestId("kv-field-edit-button").click();
            await expect(dialog).toBeVisible();
            await confirmDialog(page);

            await expect(lastNameRow.getByTestId("kv-field-input")).toBeVisible();
            await expect(firstNameRow.getByTestId("kv-field-input")).toBeHidden();
        });
    });
});
