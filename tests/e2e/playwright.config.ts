import { defineConfig, devices } from "@playwright/test";

import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
    testDir: "tests",
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: !!process.env.CI,
    retries: 2,
    expect: {
        timeout: 10000
    },
    timeout: 60000, // Some tests run long.
    reporter: [["html", { open: "never" }]],

    use: {
        baseURL: process.env.URL_ROOT || "http://localhost:3000",
        trace: "on-first-retry"
    },

    /* Configure projects for major browsers */
    projects: [
        // Authentication must run before the data setup, because the data setup extends the auth state.
        { name: "auth-setup", testMatch: /auth\.setup\.ts/ },
        {
            name: "data-setup",
            testMatch: /data\.setup\.ts/,
            dependencies: ["auth-setup"]
        },

        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                storageState: "playwright/.auth/user.json"
            },
            dependencies: ["data-setup"]
        }

        /*
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        storageState: "playwright/.auth/user.json"
      },
      dependencies: ["setup"]
    },

    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
    */

        /* Test against mobile viewports. */
        // {
        //   name: "Mobile Chrome",
        //   use: { ...devices["Pixel 5"] },
        // },
        // {
        //   name: "Mobile Safari",
        //   use: { ...devices["iPhone 12"] },
        // },

        /* Test against branded browsers. */
        // {
        //   name: "Microsoft Edge",
        //   use: { ...devices["Desktop Edge"], channel: "msedge" },
        // },
        // {
        //   name: "Google Chrome",
        //   use: { ...devices["Desktop Chrome"], channel: "chrome" },
        // },
    ]
});
