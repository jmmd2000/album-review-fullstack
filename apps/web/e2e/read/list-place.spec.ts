import { test, expect, type Page } from "@playwright/test";
import { cardLinks } from "../helpers";

/** Far enough that the header and the first covers are off screen */
const SCROLLED = 400;

const viewports = [
  { device: "phone", viewport: { width: 390, height: 500 } },
  { device: "desktop", viewport: { width: 1280, height: 400 } },
];

const scrollPosition = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Opens the list, sorts it by name, scrolls down it and opens the last album in it. */
async function openAlbumFromScrolledList(page: Page) {
  await page.goto("/albums");
  // The list arrives server rendered, so the click is retried until hydration has connected the sort
  await expect(async () => {
    await page.getByRole("button", { name: "Name" }).click();
    await expect(page).toHaveURL(/orderBy=name/, { timeout: 1000 });
  }).toPass({ timeout: 15000 });
  // The new sort scrolls to the top once it renders, so the scroll is retried until it stays
  await expect(async () => {
    await page.evaluate(position => window.scrollTo(0, position), SCROLLED);
    await page.waitForTimeout(300);
    expect(await scrollPosition(page)).toBe(SCROLLED);
  }).toPass({ timeout: 15000 });
  const listURL = page.url();

  // A click from Playwright can scroll the list first, so the page clicks the link itself
  await cardLinks(page)
    .last()
    .evaluate((link: HTMLAnchorElement) => link.click());
  await expect(page).toHaveURL(/\/albums\/[A-Za-z0-9]{22}$/);
  await expect.poll(() => scrollPosition(page)).toBe(0);
  return listURL;
}

const ownBackLink = (page: Page) => page.getByRole("main").getByRole("link", { name: "Albums", exact: true });

for (const { device, viewport } of viewports) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport });

    test("the browser's back button returns to the same place in the sorted list", async ({ page }) => {
      const listURL = await openAlbumFromScrolledList(page);

      await page.goBack();

      await expect(page).toHaveURL(listURL);
      await expect.poll(() => scrollPosition(page)).toBe(SCROLLED);
    });

    test("the album page's own link returns to the same place in the sorted list", async ({ page }) => {
      const listURL = await openAlbumFromScrolledList(page);

      await ownBackLink(page).click();

      await expect(page).toHaveURL(listURL);
      await expect.poll(() => scrollPosition(page)).toBe(SCROLLED);
    });
  });
}

test.describe("after a long read", () => {
  test.use({ viewport: viewports[0].viewport });

  test("going back keeps the place when the list has left the cache", async ({ page }) => {
    await page.clock.install();
    await openAlbumFromScrolledList(page);
    let listRequests = 0;
    await page.route(
      url => url.pathname === "/api/albums",
      async route => {
        listRequests += 1;
        await route.continue();
      }
    );
    await page.clock.runFor("10:00");

    await page.goBack();

    await expect.poll(() => scrollPosition(page)).toBe(SCROLLED);
    expect(listRequests).toBe(1);
  });
});

test("the album page's own link opens the unsorted list when the visit didn't start from a list", async ({ page }) => {
  await page.setViewportSize(viewports[1].viewport);
  await openAlbumFromScrolledList(page);
  const albumPath = new URL(page.url()).pathname;
  await page.getByRole("navigation").getByRole("link", { name: "Stats" }).click();
  await expect(page.getByRole("heading", { name: "Stats", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${albumPath}$`));

  await ownBackLink(page).click();

  await expect(page).toHaveURL(/\/albums$/);
});
