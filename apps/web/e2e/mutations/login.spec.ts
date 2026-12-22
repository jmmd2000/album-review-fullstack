import { test, expect } from "@playwright/test";
import { openAdminMenu, waitForHydration } from "../helpers";

import type { Page } from "@playwright/test";

const lockButton = (page: Page) => page.getByRole("button", { name: "Admin", exact: true });

test("the login page sends the admin home, and never to another site", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);

  await page.goto(`/login?returnTo=${encodeURIComponent("//example.com/settings")}`);
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
});

test("the menu links stay in place when the lock appears", async ({ page }) => {
  await page.goto("/albums");
  await expect(lockButton(page)).toBeVisible();

  let answerStatus = () => {};
  const held = new Promise<void>(resolve => {
    answerStatus = resolve;
  });
  await page.route(
    url => url.pathname === "/api/auth/status",
    async route => {
      await held;
      await route.continue();
    }
  );
  await page.reload();
  await waitForHydration(page);
  await expect(lockButton(page)).toHaveCount(0);
  const link = page.getByRole("link", { name: "Home", exact: true });
  const before = await link.boundingBox();

  answerStatus();
  await expect(lockButton(page)).toBeVisible();
  expect(await link.boundingBox()).toEqual(before);
});

test("closing the lock menu gives the focus back to the lock, and logging out gives it to the heading", async ({ page }) => {
  await page.goto("/albums");
  const logOut = page.getByRole("button", { name: "Log out" });
  const heading = page.getByRole("main").getByRole("heading", { level: 1 });

  await openAdminMenu(page, logOut);
  await page.keyboard.press("Escape");
  await expect(logOut).toBeHidden();
  await expect(lockButton(page)).toBeFocused();

  await openAdminMenu(page, logOut);
  await heading.click();
  await expect(logOut).toBeHidden();
  await expect(lockButton(page)).toBeFocused();

  await openAdminMenu(page, logOut);
  await logOut.click();
  await expect(lockButton(page)).toHaveCount(0);
  await expect(heading).toBeFocused();
});
