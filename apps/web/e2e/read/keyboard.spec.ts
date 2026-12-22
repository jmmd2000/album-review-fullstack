import { test, expect } from "@playwright/test";
import { REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { cardLinks, openAdminMenu, waitForHydration } from "../helpers";

import type { Page } from "@playwright/test";

const album = capturedAlbum(REVIEWED[0].spotifyID);

const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const announcement = (page: Page) => page.locator("main + [role=status]");
const lockButton = (page: Page) => page.getByRole("button", { name: "Admin", exact: true });

async function searchAlbums(page: Page, text: string) {
  const searchBox = page.getByRole("searchbox", { name: "Search albums" });
  await searchBox.fill(text);
  await searchBox.press("Enter");
  await expect(cardLinks(page)).toHaveCount(1);
  return searchBox;
}

test("a search keeps the focus in its box and reads out the results, and Back puts the old text in the box", async ({ page }) => {
  await page.goto("/albums");
  await waitForHydration(page);
  const searchBox = await searchAlbums(page, album.name);
  await expect(searchBox).toBeFocused();
  await expect(announcement(page)).toHaveText(`1 album matching ${album.name}`);

  await searchBox.fill("no album has this name");
  await searchBox.press("Enter");
  await expect(cardLinks(page)).toHaveCount(0);
  await expect(searchBox).toBeFocused();
  await expect(announcement(page)).toHaveText("No albums matching no album has this name");

  await page.goBack();
  await expect(searchBox).toHaveValue(album.name);
  await page.goBack();
  await expect(searchBox).toHaveValue("");
});

test("opening a page moves the focus to its heading, and the first page of a visit doesn't", async ({ page }) => {
  await page.goto("/albums");
  await waitForHydration(page);
  await searchAlbums(page, album.name);
  await expect(heading(page)).not.toBeFocused();

  await cardLinks(page).first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/albums/${album.spotifyID}$`));
  await expect(heading(page)).toHaveText(album.name);
  await expect(heading(page)).toBeFocused();

  await page.goBack();
  await expect(heading(page)).toContainText("Albums");
  await expect(heading(page)).toBeFocused();
});

test("a failed login is tied to the password box, and closing the menu gives the focus back to the lock", async ({ page }) => {
  await page.route(
    url => url.pathname === "/api/auth/login",
    route => route.fulfill({ status: 401, json: { message: "Wrong password" } })
  );
  await page.goto("/albums");
  await waitForHydration(page);
  const password = page.getByLabel("Password");
  await openAdminMenu(page, password);
  await password.fill("not the password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByRole("alert")).toHaveText("Wrong password");
  await expect(password).toBeFocused();
  await expect(password).toHaveAccessibleDescription("Wrong password");

  await page.keyboard.press("Escape");
  await expect(password).toBeHidden();
  await expect(lockButton(page)).toBeFocused();

  await openAdminMenu(page, password);
  await heading(page).click();
  await expect(password).toBeHidden();
  await expect(lockButton(page)).toBeFocused();
});
