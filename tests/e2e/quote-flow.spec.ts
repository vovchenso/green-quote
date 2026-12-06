import { expect, test } from "@playwright/test";

// Runs against its own greenquote_e2e database, reset and seeded before the server starts
// (tests/e2e/setup-db.mts).
test("user signs in, requests a quote and sees offers", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@test.com");
  await page.getByLabel("Password").fill("demo12345");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/quotes\/new$/);
  const menu = page.getByRole("navigation", { name: "Main" });
  await expect(menu.getByRole("link", { name: "New quote" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByLabel("Full name")).toHaveValue("Demo User");
  await expect(page.getByLabel("Email")).toHaveValue("demo@test.com");

  await page.getByLabel("Address").fill("1 Solar Street, Dublin");
  await page.getByLabel("Monthly consumption (kWh)").fill("450");
  await page.getByLabel("System size (kW)").fill("6");
  await page.getByRole("button", { name: "Get pre-qualification" }).click();

  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]{36}$/);
  await expect(page.getByText("€7,200.00").first()).toBeVisible();
  await expect(page.getByText("A (APR 6.9%)")).toBeVisible();

  const offers = page.getByRole("table", { name: "Financing offers" });
  await expect(offers.locator("tbody tr")).toHaveCount(3);
  await expect(offers).toContainText("€142.23");
  await expect(offers).toContainText("€83.23");
  await expect(offers).toContainText("€64.31");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^greenquote-quote-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.pdf$/,
  );

  await page.getByRole("link", { name: "My quotes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My quotes" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "My quotes" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(menu.getByRole("link", { name: "New quote" })).not.toHaveAttribute("aria-current");
  await expect(page.getByRole("table")).toContainText("€7,200.00");
});

test("shows a field error when the down payment covers the whole price", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@test.com");
  await page.getByLabel("Password").fill("demo12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/quotes\/new$/);

  await page.getByLabel("Address").fill("1 Solar Street, Dublin");
  await page.getByLabel("Monthly consumption (kWh)").fill("450");
  await page.getByLabel("System size (kW)").fill("6");
  await page.getByLabel("Down payment (€, optional)").fill("7200");
  await page.getByRole("button", { name: "Get pre-qualification" }).click();

  const downPayment = page.getByLabel("Down payment (€, optional)");
  await expect(downPayment).toHaveAttribute("aria-invalid", "true");
  await expect(downPayment).toHaveAccessibleDescription(
    /Down payment must be less than the system price/,
  );
  await expect(page).toHaveURL(/\/quotes\/new$/);
});

test("rejects a wrong password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@test.com");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  // Next.js renders its own route announcer as a second alert region.
  await expect(
    page.getByRole("alert").filter({ hasText: "Invalid email or password" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("checks the sign-in form before sending it", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Sign in" }).click();

  const email = page.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/Enter a valid email address/);
  await expect(page.getByLabel("Password")).toHaveAccessibleDescription(/Enter your password/);
});

test("admin returns to the filtered list after sign-in and sees who a quote belongs to", async ({
  page,
}) => {
  await page.goto("/admin/quotes?q=demo");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);

  await page.getByLabel("Email").fill("admin@test.com");
  await page.getByLabel("Password").fill("admin12345");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/admin\/quotes\?q=demo$/);
  await expect(page.getByLabel("Filter by user name or email")).toHaveValue("demo");

  await page
    .getByRole("link", { name: /^View quote from/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Pre-qualification for Demo User" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to all quotes" }).click();
  await expect(page).toHaveURL(/\/admin\/quotes$/);
});

test("a regular user can't open the admin view", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("demo@test.com");
  await page.getByLabel("Password").fill("demo12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/quotes\/new$/);

  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Admin" }),
  ).toHaveCount(0);

  await page.goto("/admin/quotes");
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});
