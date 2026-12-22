import { test, expect } from "@playwright/test";
import { BOOKMARKED_IDS, REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { buildSpotifyAlbumResponse } from "../spotifyAlbumMock";
import { fakeGenreSuggestions } from "../helpers";

import type { Page, Route } from "@playwright/test";

// This spec owns the third reviewed album. No other spec changes it.
const reviewedAlbum = capturedAlbum(REVIEWED[2].spotifyID);
// A seeded album's tracks under an ID and name no other spec uses
const newAlbum = { ...capturedAlbum(BOOKMARKED_IDS[0]), spotifyID: "UnsavedSpecAlbum000001", name: "Unsaved Spec Album" };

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
