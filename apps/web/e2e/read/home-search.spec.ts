import { test, expect } from "@playwright/test";
import { REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";

import type { Page } from "@playwright/test";

const firstAlbum = capturedAlbum(REVIEWED[0].spotifyID);
const secondAlbum = capturedAlbum(REVIEWED[1].spotifyID);

const searchBox = (page: Page) => page.getByRole("combobox", { name: "Search albums and artists" });

test("Enter opens nothing until the results for the text in the box arrive", async ({ page }) => {
  let releaseSecondSearch = () => {};
  const secondSearchReleased = new Promise<void>(resolve => (releaseSecondSearch = resolve));
  await page.route(
    url => url.pathname === "/api/home/search" && url.searchParams.get("query") === secondAlbum.name,
    async route => {
      await secondSearchReleased;
      await route.continue();
    }
  );
  await page.goto("/");
  await expect(async () => {
    await searchBox(page).fill(firstAlbum.name);
    await expect(page.getByRole("option", { name: firstAlbum.name }).first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });

  await searchBox(page).fill(secondAlbum.name);
  await searchBox(page).press("Enter");
  // Long enough for the second search to start, so this Enter lands while it loads
  await page.waitForTimeout(500);
  await searchBox(page).press("Enter");
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/$/);

  releaseSecondSearch();
  await expect(page.getByRole("option", { name: secondAlbum.name }).first()).toBeVisible();
  await searchBox(page).press("Enter");
  await expect(page).toHaveURL(new RegExp(`/albums/${secondAlbum.spotifyID}$`));
});

test("text typed before the page's scripts load stays in the box and is searched", async ({ page }) => {
  let releaseScripts = () => {};
  const scriptsReleased = new Promise<void>(resolve => (releaseScripts = resolve));
  await page.route("**/*", async route => {
    const request = route.request();
    // This one sits in the head without defer, so holding it would hold the whole page
    const blocksPage = request.url().endsWith("/glitchtip-config.js");
    if (request.resourceType() === "script" && !blocksPage) await scriptsReleased;
    await route.continue();
  });

  await page.goto("/", { waitUntil: "commit" });
  await searchBox(page).fill(firstAlbum.name);
  releaseScripts();

  await expect(page.getByRole("option", { name: firstAlbum.name }).first()).toBeVisible({ timeout: 15000 });
  await expect(searchBox(page)).toHaveValue(firstAlbum.name);
});
