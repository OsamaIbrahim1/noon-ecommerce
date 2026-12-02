// @ts-check
const { test, expect } = require("@playwright/test");

// Needs the seeded demo data: `npm run seed:admin` and `npm run seed:data` in api/.
const CUSTOMER = {
  email: process.env.DEMO_EMAIL || "customer@noonstore.dev",
  password: process.env.DEMO_PASSWORD || "Demo@12345",
};

async function login(page, { email, password }) {
  await page.goto("/#/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /log ?in|sign ?in/i }).click();
  await expect(page).not.toHaveURL(/login/);
}

test("a customer can browse the seeded catalogue", async ({ page }) => {
  // /products is a protected route: a visitor is sent to the login page, so log in first.
  await login(page, CUSTOMER);
  await page.goto("/#/products");
  await expect(
    page.getByRole("button", { name: /add to cart/i }).first(),
  ).toBeVisible();
  await page
    .getByPlaceholder(/search/i)
    .first()
    .fill("phone");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=phone/);
});

test("dark mode toggle persists across a reload", async ({ page }) => {
  await page.goto("/#/");
  const html = page.locator("html");
  const before = await html.getAttribute("data-bs-theme");
  await page
    .getByRole("button", { name: /theme|dark|light/i })
    .first()
    .click();
  const after = await html.getAttribute("data-bs-theme");
  expect(after).not.toBe(before);
  await page.reload();
  await expect(html).toHaveAttribute(
    "data-bs-theme",
    /** @type {string} */ (after),
  );
});

test("customer logs in, buys with cash on delivery and sees the order", async ({
  page,
}) => {
  await login(page, CUSTOMER);

  await page.goto("/#/products");
  await page
    .getByRole("button", { name: /add to cart/i })
    .first()
    .click();

  await page.goto("/#/cart");
  await page.getByRole("link", { name: /checkout/i }).click();

  await page.getByLabel("Phone").fill("01012345678");
  await page.getByLabel("Address").fill("1 Tahrir Square");
  await page.getByLabel("Country").fill("Egypt");
  await page.getByLabel("City").fill("Cairo");
  await page.getByLabel("Postal code").fill("11511");
  await page.getByRole("button", { name: /place order/i }).click();

  await page.goto("/#/Orders");
  await expect(
    page.getByRole("link", { name: /details/i }).first(),
  ).toBeVisible();
});

test("a normal customer does not see the dashboard", async ({ page }) => {
  await login(page, CUSTOMER);
  await expect(page.getByRole("link", { name: /dashboard/i })).toHaveCount(0);
  await page.goto("/#/admin");
  // The admin route stays on the same URL but shows a 403 instead of the dashboard.
  await expect(page.getByText(/administrators only/i)).toBeVisible();
});
