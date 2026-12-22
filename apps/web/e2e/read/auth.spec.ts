import { test, expect } from "@playwright/test";
import { openAdminMenu, submitPassword, waitForHydration } from "../helpers";

test("a visitor gets no lock, and an admin page leads to the login page", async ({ page }) => {
  await page.goto("/");
  await waitForHydration(page);
  await expect(page.getByRole("button", { name: "Admin" })).toHaveCount(0);
  await expect(page.locator('a[href^="/login"]')).toHaveCount(0);

  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("logging in opens the admin page that was asked for, and logging out there locks it again", async ({ page }) => {
  await page.goto("/bookmarks?search=rock%20%26%20roll");
  await submitPassword(page);

  await expect(page).toHaveURL(/\/bookmarks\?/);
  await expect(page.getByRole("searchbox", { name: "Search bookmarks" })).toHaveValue("rock & roll");
  await expect(page.getByRole("heading", { name: "Bookmarks", level: 1 })).toBeFocused();

  await openAdminMenu(page, page.getByRole("button", { name: "Log out" }));
  await page.getByRole("button", { name: "Log out" }).click();

  await expect(page.getByLabel("Password")).toBeFocused();
  await page.goto("/bookmarks");
  await expect(page).toHaveURL(/\/login\?/);
});

test("the server's login page tells search engines not to list it", async ({ request }) => {
  const response = await request.get("/login");
  expect(await response.text()).toMatch(/<meta name="robots" content="noindex"/);
});
