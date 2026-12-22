import { test, expect } from "@playwright/test";
import { REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { buildSpotifyAlbumResponse } from "../spotifyAlbumMock";
import { fakeGenreSuggestions, waitForHydration } from "../helpers";

import type { Page } from "@playwright/test";

// Every request that would change something is answered here, so this spec shares its albums safely
const albums = REVIEWED.slice(0, 3).map(review => capturedAlbum(review.spotifyID));
const twoArtistAlbum = { ...capturedAlbum(REVIEWED[6].spotifyID), spotifyID: "KeyboardSpecAlbum00001" };

const announcement = (page: Page) => page.locator("main + [role=status]");
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });

/** Answers the bookmark requests from a list in the test. `totalCount` can be higher than the list, so it has more pages. */
async function fakeBookmarks(page: Page, extraCount = 0) {
  let bookmarks = albums.map(album => ({ ...album, artistName: album.artists[0].name, artistSpotifyID: album.artists[0].spotifyID, releaseYear: 2024, finalScore: null }));
  await page.route(
    url => url.pathname === "/api/bookmarks",
    route => route.fulfill({ json: { albums: bookmarks, totalCount: bookmarks.length + extraCount } })
  );
  await page.route(
    url => /^\/api\/bookmarks\/.+\/remove$/.test(url.pathname),
    route => {
      const removedID = new URL(route.request().url()).pathname.split("/")[3];
      bookmarks = bookmarks.filter(album => album.spotifyID !== removedID);
      return route.fulfill({ status: 204 });
    }
  );
}

test("removing a bookmark moves the focus to a neighbour, and to the heading after the last one", async ({ page }) => {
  await fakeBookmarks(page);
  await page.goto("/bookmarks");
  await waitForHydration(page);
  const button = (index: number) => page.getByRole("button", { name: `Bookmark ${albums[index].name}` });

  await button(1).focus();
  await page.keyboard.press("Enter");
  await expect(button(1)).toHaveCount(0);
  await expect(button(2)).toBeFocused();
  await expect(announcement(page)).toHaveText("2 bookmarks");

  await page.keyboard.press("Enter");
  await expect(button(2)).toHaveCount(0);
  await expect(button(0)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(button(0)).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
});

test("another page of a list moves the focus to the heading", async ({ page }) => {
  await fakeBookmarks(page, 60);
  await page.goto("/bookmarks");
  await waitForHydration(page);

  await page.getByRole("link", { name: "Next page" }).focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/page=2/);
  await expect(heading(page)).toBeFocused();
});

test.describe("the review form", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(
      url => url.pathname === `/api/spotify/albums/${twoArtistAlbum.spotifyID}`,
      route => route.fulfill({ json: buildSpotifyAlbumResponse(twoArtistAlbum) })
    );
    await page.route(
      url => url.pathname.startsWith("/api/drafts/"),
      route => route.fulfill({ status: 204 })
    );
    await fakeGenreSuggestions(page, [
      { name: "neo soul", isNew: false },
      { name: "trap", isNew: false },
    ]);
    await page.goto(`/albums/${twoArtistAlbum.spotifyID}/create`);
    await waitForHydration(page);
  });

  test("removing a genre or a colour moves the focus to a neighbour", async ({ page }) => {
    await page.getByRole("button", { name: "Add neo soul" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Add trap" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("group", { name: "Genres" })).toBeFocused();

    await page.getByRole("button", { name: "Remove neo soul" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Remove trap" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /^Remove (neo|trap)/ })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Genres" })).toBeFocused();

    const removeColour = page.getByRole("button", { name: /^Remove colour/ });
    const count = await removeColour.count();
    await removeColour.last().focus();
    for (let left = count - 1; left > 0; left--) {
      await page.keyboard.press("Enter");
      await expect(removeColour).toHaveCount(left);
      await expect(removeColour.last()).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Add a colour" })).toBeFocused();
  });

  test("the formatting buttons are one Tab stop, and typing in the album search doesn't move between them", async ({ page }) => {
    const toolbar = page.getByRole("toolbar", { name: "Formatting" });
    await toolbar.getByRole("button", { name: "Bold" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(toolbar.getByRole("button", { name: "Italic" })).toBeFocused();
    await page.keyboard.press("Tab");
    const reviewText = page.getByLabel("Review", { exact: true });
    await expect(reviewText).toBeFocused();

    await reviewText.fill(albums[0].name);
    // The draft save has its own announcement
    await expect(announcement(page)).toHaveText("Draft saved");
    await reviewText.selectText();
    await toolbar.getByRole("button", { name: "Album" }).click();
    const search = page.getByRole("searchbox", { name: "Search reviewed albums" });
    await expect(announcement(page)).toHaveText("1 album");
    for (const key of ["End", "ArrowRight", "Home", "ArrowLeft"]) await page.keyboard.press(key);
    await expect(search).toBeFocused();

    await search.fill("no album has this name");
    await expect(announcement(page)).toHaveText("No reviewed album matches that.");
  });

  test("no control has the focus while it is under the bar with the score on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Cancel" }).focus();
    const saveButton = page.getByRole("button", { name: "Save review" });
    const hidden: string[] = [];
    let stops = 0;

    await page.keyboard.press("Tab");
    while (!(await saveButton.evaluate(button => button === document.activeElement))) {
      stops++;
      const control = await page.evaluate(() => {
        const focused = document.activeElement;
        if (!focused) return null;
        // A checkbox is drawn by its label
        const drawn = focused.closest("label") ?? focused;
        const { left, width, bottom } = drawn.getBoundingClientRect();
        const atItsBottomEdge = document.elementFromPoint(left + width / 2, bottom - 2);
        return { name: focused.getAttribute("aria-label") ?? focused.textContent, isCovered: !drawn.contains(atItsBottomEdge) && !atItsBottomEdge?.contains(drawn) };
      });
      if (!control || control.isCovered) hidden.push(control?.name ?? "nothing focused");
      await page.keyboard.press("Tab");
    }

    expect(stops).toBeGreaterThan(twoArtistAlbum.tracks.length);
    expect(hidden).toEqual([]);
  });

  test("each artist checkbox names its artist", async ({ page }) => {
    for (const artist of twoArtistAlbum.artists) {
      await expect(page.getByRole("checkbox", { name: `Credited, ${artist.name}` })).toBeVisible();
      await expect(page.getByRole("checkbox", { name: `Counts towards their score, ${artist.name}` })).toBeVisible();
    }
  });

  test("the draft status is read out for each save, and not as its time changes", async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await waitForHydration(page);
    await page.getByLabel("Review", { exact: true }).fill("First");
    await page.clock.runFor(2000);
    await expect(announcement(page)).toHaveText("Draft saved");
    await announcement(page).evaluate(region => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      new MutationObserver(() => region.textContent && heard.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
    });

    await page.clock.runFor("05:00");
    await expect(page.getByText(/Draft saved [45] min ago/)).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "min ago" })).toHaveCount(0);
    expect(await page.evaluate(() => Reflect.get(window, "heard"))).toEqual([]);

    await page.getByLabel("Review", { exact: true }).fill("Second");
    await page.clock.runFor(2000);
    await expect.poll(() => page.evaluate(() => Reflect.get(window, "heard"))).toEqual(["Draft saved"]);
  });
});
