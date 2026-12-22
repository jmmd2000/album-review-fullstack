import { test, expect } from "@playwright/test";
import { BOOKMARKED_IDS, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { buildSpotifyAlbumResponse } from "../spotifyAlbumMock";
import { cardFor, fakeGenreSuggestions, rateTracks, shownScoreOf } from "../helpers";

import type { Page } from "@playwright/test";

const seededAlbum = capturedAlbum(BOOKMARKED_IDS[0]);
// A seeded album under a name and IDs no other spec uses, so this spec can review and delete it
const album = {
  ...seededAlbum,
  spotifyID: "SearchScoreSpecAlbum01",
  name: "Search Score Spec Album",
  tracks: seededAlbum.tracks.map((track, index) => ({ ...track, spotifyID: `SearchScoreSpecTrk${String(index).padStart(4, "0")}` })),
};

const scoreWhenRated = (rating: number) => String(shownScoreOf(album.tracks.map(track => ({ ...track, rating }))));

/** Answers the Spotify search with the one album, and the score the API has for it now. */
async function fakeAlbumSearch(page: Page) {
  await page.route("**/api/spotify/albums/search**", async route => {
    const review = await page.request.get(`/api/albums/${album.spotifyID}`);
    const finalScore = review.ok() ? (await review.json()).album.finalScore : null;
    const result = {
      spotifyID: album.spotifyID,
      name: album.name,
      artistName: album.artists[0].name,
      artistSpotifyID: album.artists[0].spotifyID,
      releaseYear: 2012,
      imageURLs: buildSpotifyAlbumResponse(album).album.images,
      finalScore,
      bookmarked: false,
      releaseType: "album",
      affectsArtistScore: true,
    };
    await route.fulfill({ json: { albums: [result], nextOffset: null } });
  });
}

async function saveWithRating(page: Page, rating: number) {
  await rateTracks(
    page,
    album.tracks.map(() => rating)
  );
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page).toHaveURL(new RegExp(`/albums/${album.spotifyID}$`), { timeout: 15000 });
}

/** Goes back through the visit to the search results, without a reload, so the page's cached results are the ones on show. */
async function goBackToSearch(page: Page) {
  await expect(async () => {
    if (!page.url().includes("/search?query=")) await page.goBack();
    expect(page.url()).toContain("/search?query=");
  }).toPass({ timeout: 15000 });
}

test("search results show the current score after a review is saved, edited and deleted", async ({ page }) => {
  await fakeAlbumSearch(page);
  await fakeGenreSuggestions(page, null);
  await page.route(
    url => url.pathname === `/api/spotify/albums/${album.spotifyID}`,
    route => route.fulfill({ json: buildSpotifyAlbumResponse(album) })
  );
  const card = cardFor(page, album.name);
  await page.goto(`/search?query=spec`);
  await expect(card).toBeVisible();
  await expect(card.locator("[data-tier]")).toHaveCount(0);

  await card.getByRole("link").click();
  await saveWithRating(page, 6);
  await goBackToSearch(page);
  await expect(card).toContainText(scoreWhenRated(6));

  await card.getByRole("link").click();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await saveWithRating(page, 9);
  await goBackToSearch(page);
  await expect(card).toContainText(scoreWhenRated(9));

  await card.getByRole("link").click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete review" }).click();
  await expect(page).toHaveURL(/\/albums$/, { timeout: 15000 });
  await goBackToSearch(page);
  await expect(card).toBeVisible();
  await expect(card.locator("[data-tier]")).toHaveCount(0);
});
