import { test, expect } from "@playwright/test";
import { REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { waitForHydration } from "../helpers";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const album = capturedAlbum(REVIEWED[1].spotifyID);

test("a tap on a crowded chart shows the album as a card, and the card opens it", async ({ page }) => {
  await page.goto("/stats");
  await waitForHydration(page);
  const links = page.getByRole("main").locator(`a[href="/albums/${album.spotifyID}"]`);
  const dot = page.getByRole("link", { name: `${album.name} by ` });
  const countBefore = await links.count();

  await dot.tap();

  await expect(links).toHaveCount(countBefore + 1);
  await expect(page).toHaveURL(/\/stats$/);
  const card = page.locator("a:focus");
  await expect(card).toContainText(album.name);

  await page.getByRole("heading", { name: "Highs and lows" }).tap();
  await expect(links).toHaveCount(countBefore);

  await dot.tap();
  await card.tap();
  await expect(page).toHaveURL(new RegExp(`/albums/${album.spotifyID}$`));
});
