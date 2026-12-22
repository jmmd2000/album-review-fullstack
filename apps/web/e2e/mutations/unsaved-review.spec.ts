import { test, expect } from "@playwright/test";
import { BOOKMARKED_IDS, REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { buildSpotifyAlbumResponse } from "../spotifyAlbumMock";
import { fakeGenreSuggestions, rateTracks } from "../helpers";

import type { Page, Route } from "@playwright/test";

// This spec owns the fifth reviewed album. No other spec changes it.
const reviewedAlbum = capturedAlbum(REVIEWED[4].spotifyID);
// A seeded album under a name and IDs no other spec uses, so saving it can't clash with theirs
const seededAlbum = capturedAlbum(BOOKMARKED_IDS[0]);
const newAlbum = {
  ...seededAlbum,
  spotifyID: "UnsavedSpecAlbum000001",
  name: "Unsaved Spec Album",
  tracks: seededAlbum.tracks.map((track, index) => ({ ...track, spotifyID: `UnsavedSpecTrack${String(index).padStart(6, "0")}` })),
};

const forms = [
  { kind: "a new review", album: newAlbum, page: `/albums/${newAlbum.spotifyID}/create`, saveRequest: "/api/albums/create" },
  { kind: "an edit", album: reviewedAlbum, page: `/albums/${reviewedAlbum.spotifyID}/edit`, saveRequest: `/api/albums/${reviewedAlbum.spotifyID}/edit` },
];

const reviewText = (page: Page) => page.getByLabel("Review", { exact: true });
test.beforeEach(async ({ page }) => {
  await page.route(
    url => url.pathname === `/api/spotify/albums/${newAlbum.spotifyID}`,
    route => route.fulfill({ json: buildSpotifyAlbumResponse(newAlbum) })
  );
  await fakeGenreSuggestions(page, [{ name: "neo soul", isNew: false }]);
});

for (const form of forms) {
  test(`${form.kind} can't be changed while it saves, and can be again after the save fails`, async ({ page }) => {
    let heldSave: Route | undefined;
    await page.route(
      url => url.pathname === form.saveRequest,
      route => {
        heldSave = route;
      }
    );
    await page.goto(form.page);
    await reviewText(page).fill("Typed before the save");
    const fields = page.locator("form").filter({ has: reviewText(page) });
    const controls = fields.locator("input, textarea, button").filter({ hasNotText: "Cancel" });
    const enabledBefore = await controls.and(page.locator(":enabled")).count();

    await page.getByRole("button", { name: "Save review" }).click();
    await expect.poll(() => heldSave !== undefined).toBe(true);

    await expect(controls.and(page.locator(":enabled"))).toHaveCount(0);

    await heldSave?.fulfill({ status: 500, json: { message: "Internal server error" } });

    await expect(controls.and(page.locator(":enabled"))).toHaveCount(enabledBefore);
    await expect(reviewText(page)).toHaveValue("Typed before the save");
    await reviewText(page).fill("Typed after the save failed");
    await expect(reviewText(page)).toHaveValue("Typed after the save failed");
  });
}

test("a review and a draft that both fail to save lose nothing, and the review can be saved again", async ({ page }) => {
  const saves: unknown[] = [];
  await page.route(
    url => url.pathname === "/api/albums/create",
    route => {
      saves.push(route.request().postDataJSON());
      return saves.length === 1 ? route.fulfill({ status: 500, json: { message: "Internal server error" } }) : route.fulfill({ status: 201 });
    }
  );
  await page.route(
    url => url.pathname === `/api/drafts/${newAlbum.spotifyID}`,
    route => route.fulfill({ status: 500, json: { message: "Internal server error" } })
  );
  await page.goto(`/albums/${newAlbum.spotifyID}/create`);
  await rateTracks(
    page,
    newAlbum.tracks.map((_, index) => (index % 10) + 1)
  );
  await page.getByRole("button", { name: "Best" }).first().click();
  await page.getByRole("slider", { name: "Bonus" }).fill("2.5");
  await page.getByRole("button", { name: "Add neo soul" }).click();
  await reviewText(page).fill("Typed before both saves failed");
  await expect(page.getByRole("main").getByText(/^Draft not saved/)).toBeVisible();

  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByText(/^Review not saved/)).toBeVisible();
  await expect(page.getByRole("main").getByText(/^Draft not saved/)).toBeVisible();

  await page.getByRole("button", { name: "Save review" }).click();
  await expect.poll(() => saves.length).toBe(2);
  expect(saves[0]).toMatchObject({ reviewContent: "Typed before both saves failed", bonus: 2.5, genres: ["neo soul"] });
  expect(saves[1]).toEqual(saves[0]);
});

/** Logs in through the notice, saves, and checks the album page shows what was typed before the login ended. */
async function logInAndSave(page: Page, albumID: string, text: string) {
  const notice = page.getByRole("main").filter({ has: page.getByText("Log in to save this review.") });
  await notice.getByLabel("Password").fill(process.env.ADMIN_PASSWORD ?? "");
  await notice.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Log in to save this review.")).toBeHidden();
  await expect(reviewText(page)).toHaveValue(text);

  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page).toHaveURL(new RegExp(`/albums/${albumID}$`), { timeout: 15000 });
  await expect(page.getByText(text)).toBeVisible();
}

test("an edit stays open when the login ends in another tab, and saves after logging in again", async ({ page, context }) => {
  const text = "Typed before the other tab logged out";
  await page.goto(`/albums/${reviewedAlbum.spotifyID}/edit`);
  await reviewText(page).fill(text);

  await context.clearCookies();
  // Playwright's tabs are always visible, so this stands in for coming back to this one
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));

  await expect(page.getByText("Log in to save this review.")).toBeVisible();
  await expect(reviewText(page)).toHaveValue(text);
  await logInAndSave(page, reviewedAlbum.spotifyID, text);
});

test("a new review stays open when its save finds the login has ended, and saves after logging in again", async ({ page, context }) => {
  const text = "Typed before the login ran out";
  await page.goto(`/albums/${newAlbum.spotifyID}/create`);
  await rateTracks(
    page,
    newAlbum.tracks.map(() => 7)
  );
  await reviewText(page).fill(text);

  await context.clearCookies();
  await page.getByRole("button", { name: "Save review" }).click();

  await expect(page.getByText("Log in to save this review.")).toBeVisible();
  await expect(reviewText(page)).toHaveValue(text);
  await logInAndSave(page, newAlbum.spotifyID, text);
});
