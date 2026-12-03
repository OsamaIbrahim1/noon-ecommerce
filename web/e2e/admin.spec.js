// @ts-check
const { test, expect } = require("@playwright/test");

// Runs only when an admin account is provided (CI creates one with `npm run seed:admin`).
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

// Logs in through the UI and fails with the page's own error text if the login is refused,
// so a CI failure says "Invalid login credentials" instead of a 60 second timeout.
async function loginAsAdmin(page) {
  await page.goto("/#/login");
  await page.getByLabel("Email").fill(/** @type {string} */ (ADMIN_EMAIL));
  await page
    .getByLabel("Password", { exact: true })
    .fill(/** @type {string} */ (ADMIN_PASSWORD));
  await page.getByRole("button", { name: /log ?in|sign ?in/i }).click();
  try {
    await expect(page).not.toHaveURL(/login/, { timeout: 10_000 });
  } catch {
    const shown = (
      await page.locator(".alert, .text-danger, [role=alert]").allInnerTexts()
    ).join(" | ");
    throw new Error(
      `Admin login did not succeed. Page says: ${shown || "(no message)"}`,
    );
  }
}
test.skip(
  !ADMIN_EMAIL || !ADMIN_PASSWORD,
  "set ADMIN_EMAIL and ADMIN_PASSWORD to run the dashboard tests",
);

test("admin opens the dashboard from the navbar and edits a product's stock", async ({
  page,
}) => {
  await loginAsAdmin(page);

  await page.getByRole("link", { name: /dashboard/i }).click();
  await expect(page).toHaveURL(/#\/admin/);

  await page
    .getByRole("link", { name: /products/i })
    .first()
    .click();
  const row = page.locator("tbody tr").first();
  await row.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByText(/add images/i)).toBeVisible();
  const stock = page.locator("tbody input[type=number]").last();
  await stock.fill("77");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Product updated")).toBeVisible();
});

test("admin sees the users screen", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/#/admin/users");
  await expect(page.getByText(ADMIN_EMAIL || "")).toBeVisible();
});
