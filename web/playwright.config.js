// End-to-end tests: a real browser drives the real web app against the real API + MongoDB.
// Local:  start Mongo, then in api/: npm run seed:admin && npm run seed:data && npm start (AUTO_VERIFY_EMAIL=true)
//         in web/: npm run e2e        (starts `npm start` on :3001 automatically unless it is already running)
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3001",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm start",
        url: "http://localhost:3001",
        reuseExistingServer: true,
        timeout: 180_000,
        env: { PORT: "3001", BROWSER: "none", REACT_APP_API_URL: process.env.REACT_APP_API_URL || "http://localhost:3000" },
      },
});
