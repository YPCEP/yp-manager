import { expect, test as setup } from "@playwright/test";

const authToken = process.env.DEV_AUTH_TOKEN;
const authFile = "playwright/.auth/user.json";

setup("authenticate", async ({ request }) => {
    if (!authToken) {
        throw new Error("DEV_AUTH_TOKEN is not set. Check the .env file at the repository root.");
    }

    const response = await request.get(`/api/auth/callback/dev?token=${authToken}`);
    await expect(response).toBeOK();
    await request.storageState({ path: authFile });
});
