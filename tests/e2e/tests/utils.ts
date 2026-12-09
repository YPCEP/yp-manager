import { expect, Locator, Page } from "@playwright/test";

const makeUid = () => Math.random().toString(36).slice(0, 6);

const confirmDialog = async (page: Page) => {
    const dialog = page.getByTestId("confirm-dialog");
    await expect(dialog).toBeVisible();

    const confirmBtn = dialog.getByTestId("confirm-dialog-button");
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    // The dialog stays mounted during the close animation.
    await expect(dialog).toBeHidden();
};

/**
 * Returns the first row of a table list. Pass a page or a scoped locator such as a modal.
 */
const getFirstTableRow = async (root: Locator | Page) => {
    const row = root.getByTestId("table-row").first();
    await expect(row).toBeVisible();

    // Ensure the row has at least one cell rendered.
    await expect(row.getByTestId(/^cell-/).first()).toBeVisible();

    return row;
};

/**
 * Finds a table row by its visible text. This is scoped to table rows only, so other page content
 * cannot accidentally match.
 */
const getTableRow = (root: Locator | Page, text: string) => root.getByTestId("table-row").filter({ hasText: text });

/**
 * Returns a row in a key/value detail table by its field key.
 */
const getFieldRow = (page: Page, fieldName: string) =>
    page.locator(`[data-testid="kv-row"][data-field-key="${fieldName}"]`);

/**
 * Creates a registration through the development-only seeding endpoint.
 *
 * This keeps e2e setup independent of the registration form and creator UI, and works
 * whenever the local dev server (Next.js + API) is running.
 */
const createRegistrationServerSide = async (
    page: Page,
    roleId: string,
    data: Record<string, string>
): Promise<string> => {
    const response = await page.request.post(`/api/dev/registrations/${roleId}`, { data });

    if (!response.ok()) {
        throw new Error(
            `Could not create a ${roleId} registration through the dev API (${response.status()}): ${await response.text()}`
        );
    }

    const registrationId = await response.json();
    if (typeof registrationId !== "string" || registrationId.length === 0) {
        throw new Error(`The dev API returned an unexpected registration id: ${JSON.stringify(registrationId)}`);
    }

    return registrationId;
};

// Function that takes a page with an open "Assign to" modal and selects the first person, returning their name.
const assignWithModal = async (page: Page) => {
    const assignToModal = page.getByTestId("modal").filter({ has: page.getByTestId("assign-modal-title") });
    await expect(assignToModal).toBeVisible();

    const row = await getFirstTableRow(assignToModal);
    const selectBtn = row.getByTestId("cell-Action").getByRole("button", { name: "Select", exact: true });
    await expect(selectBtn).toBeVisible();

    // Get name of selected user.
    const nameCell = row.getByTestId("cell-Name");
    const fNameCell = row.getByTestId("cell-First Name");
    const lNameCell = row.getByTestId("cell-Last Name");
    await expect(nameCell.or(fNameCell.and(lNameCell))).toBeVisible();

    let name;
    if (await nameCell.isVisible()) {
        name = await nameCell.innerText();
    } else {
        name = (await fNameCell.innerText()) + " " + (await lNameCell.innerText());
    }

    await selectBtn.click();

    // Modal should close.
    await expect(assignToModal).toBeHidden();

    // Return name of selected person.
    return name;
};

/**
 * Creates a Young Professional registration directly through the dev API, then opens it.
 * Use this for setup in most tests to save time.
 */
const createYPServerSide = async (page: Page, data: any = {}) => {
    const uid = makeUid();
    const firstName = data.firstName || "YP-First";
    const lastName = data.lastName || "YP-Last";
    const email = data.email || `${uid}@ypcep.org`;

    const registrationId = await createRegistrationServerSide(page, "youngprofessional", {
        "First Name": firstName,
        "Last Name": lastName,
        Email: email
    });

    await page.goto(`/manage/registrations/view/${registrationId}`);
    await expect(page.getByTestId("kv-table")).toBeVisible();
    await expect(getFieldRow(page, "First Name")).toContainText(firstName);

    return registrationId;
};

export {
    assignWithModal,
    confirmDialog,
    createRegistrationServerSide,
    createYPServerSide,
    getFieldRow,
    getFirstTableRow,
    getTableRow,
    makeUid
};
