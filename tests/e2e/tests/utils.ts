import { expect, Locator, Page } from "@playwright/test";
import path from "path";

const makeUid = () => Math.random().toString(36).slice(0, 6);

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
 * Resolves a form field by its label. The label's `for` attribute is used to find the associated
 * input, select, or textarea, so this does not depend on DOM nesting or input type.
 */
const getFormField = async (page: Page, fieldName: string) => {
    const label = page
        .locator("label")
        .filter({ hasText: new RegExp(`^${escapeRegExp(fieldName)}\\*?$`) })
        .first();
    await expect(label).toBeVisible();

    const fieldId = await label.getAttribute("for");
    if (!fieldId) {
        throw new Error(`The label "${fieldName}" does not have a for attribute.`);
    }

    const field = page.locator(`[id="${fieldId}"]`);
    await expect(field).toBeVisible();
    return field;
};

/**
 * Selects the first real option of a select field, waiting for async options to load.
 */
const selectFirstOption = async (page: Page, fieldName: string) => {
    const field = await getFormField(page, fieldName);
    await expect(field.locator("option").nth(1)).toHaveCount(1);
    await field.selectOption({ index: 1 });
};

/**
 * Attaches the resume fixture to the form's file field.
 */
const uploadResume = async (page: Page) => {
    // The PDF fixture used whenever a registration form asks for a resume.
    const resumeFixturePath = path.resolve(__dirname, "../fixtures/resume.pdf");

    const field = await getFormField(page, "Resume");
    await field.setInputFiles(resumeFixturePath);

    // Make sure the browser actually attached the file before submitting.
    const fileCount = await field.evaluate((input: HTMLInputElement) => input.files?.length ?? 0);
    expect(fileCount, "Expected the resume to be attached to the form").toBe(1);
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

const fillYPFormManual = async (page: Page, data: any = {}) => {
    const uid = makeUid();
    const firstName = data.firstName || "YP-First";
    const lastName = data.lastName || "YP-Last";
    const email = data.email || `${uid}@ypcep.org`;

    // Personal Information Section
    await selectFirstOption(page, "Industry of Interest");
    await selectFirstOption(page, "Region");
    await selectFirstOption(page, "Program(s) Applying For");
    await (await getFormField(page, "First Name")).fill(firstName);
    await (await getFormField(page, "Last Name")).fill(lastName);
    await (await getFormField(page, "Email")).fill(email);
    await (await getFormField(page, "Phone")).fill("555-123-4567");
    await selectFirstOption(page, "Gender");
    await (await getFormField(page, "Year of Birth")).fill("1998");

    // Address Section
    await (await getFormField(page, "City")).fill("Codeville");
    await (await getFormField(page, "State/Province/Region")).fill("Testopia");
    await selectFirstOption(page, "Country");

    // Education Section
    await (await getFormField(page, "Languages")).fill("English, Spanish");
    await selectFirstOption(page, "Education Level");
    await selectFirstOption(page, "Employment Status");
    await (await getFormField(page, "Est. Graduation Date")).fill("2020-05-10");

    // Essay Section
    await (await getFormField(page, "Interest")).fill("val_interest");
    await (await getFormField(page, "Short Essay")).fill("This program will provide invaluable mentorship.");

    // Upload a resume, since the public form allows an optional PDF resume.
    await uploadResume(page);

    // LinkedIn
    await (await getFormField(page, "LinkedIn URL")).fill("https://www.linkedin.com/in/johndoe-example");

    // Signature Section
    await (await getFormField(page, "Signature")).fill(`${firstName} ${lastName}`);

    // Submit the form.
    const submitButton = page.getByTestId("form-submit-button");
    await expect(submitButton).toBeVisible();
    await submitButton.click();
};

const fillCoachFormManual = async (page: Page, data: any = {}) => {
    const uid = makeUid();
    const firstName = data.firstName || "Coach-First";
    const lastName = data.lastName || "Coach-Last";
    const email = data.email || `${uid}@coach.org`;

    // Personal Information Section
    await selectFirstOption(page, "Industry of Interest");
    await selectFirstOption(page, "Region");
    await selectFirstOption(page, "Register As");
    await (await getFormField(page, "First Name")).fill(firstName);
    await (await getFormField(page, "Last Name")).fill(lastName);
    await (await getFormField(page, "Email")).fill(email);
    await (await getFormField(page, "Phone")).fill("555-987-6543");
    await selectFirstOption(page, "Gender");
    await (await getFormField(page, "Year of Birth")).fill("1985");

    // Address Section
    await (await getFormField(page, "City")).fill("Guidance");
    await (await getFormField(page, "State/Province/Region")).fill("Leadshire");
    await selectFirstOption(page, "Country");

    // Employment Info Section
    await (await getFormField(page, "Languages")).fill("English, French");
    await selectFirstOption(page, "Work Situation");
    await (await getFormField(page, "Company")).fill("Global Corp Inc.");
    await (await getFormField(page, "Years Employed")).fill("10");

    // Upload a resume, since the public form allows an optional PDF resume.
    await uploadResume(page);

    // Signature Section
    await (await getFormField(page, "Signature")).fill(`${firstName} ${lastName}`);

    // Submit the form.
    const submitButton = page.getByTestId("form-submit-button");
    await expect(submitButton).toBeVisible();
    await submitButton.click();
};

export {
    assignWithModal,
    confirmDialog,
    createRegistrationServerSide,
    createYPServerSide,
    fillCoachFormManual,
    fillYPFormManual,
    getFieldRow,
    getFirstTableRow,
    getFormField,
    getTableRow,
    makeUid
};
