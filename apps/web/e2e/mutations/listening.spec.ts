import { test, expect, type Page } from "@playwright/test";
import { REVIEWED, capturedAlbum } from "../../../api/src/db/fixtures/fixtures";
import { cardLinks, openAdminMenu } from "../helpers";

const album = capturedAlbum(REVIEWED[0].spotifyID);
const artist = album.artists[0];

// Numbers that no seeded page shows
const PLAYS = 7391;
const MINUTES = 28417;
const months = [{ month: "2026-10", plays: PLAYS, minutes: MINUTES, rank: 1 }];
const listening = { plays: PLAYS, minutes: MINUTES, firstPlayedAt: "2026-10-01T12:00:00.000Z", months };

const topEntry = { id: artist.spotifyID, rank: 1, name: artist.name, artistNames: [], imageURLs: [], largeImageURL: null, plays: PLAYS, minutes: MINUTES, albumCount: 1, score: null, change: null };

/** Answers every listening request, because the seeded library has no plays. Each custom period gets the plays given for its From date. */
async function fakeListening(page: Page, playsByFrom: Record<string, number> = {}) {
  await page.route(
    url => url.pathname.startsWith("/api/listening"),
    route => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace("/api/listening", "");
      const plays = playsByFrom[url.searchParams.get("from") ?? ""] ?? PLAYS;
      if (path.startsWith("/artist/")) return route.fulfill({ json: { ...listening, trackPlays: {}, trackMinutes: {}, albumPlays: {}, albumMinutes: {}, gigDates: [] } });
      if (path.startsWith("/album/")) return route.fulfill({ json: { ...listening, trackPlays: { [album.tracks[0].spotifyID]: PLAYS } } });
      if (path === "/top")
        return route.fulfill({
          json: { kind: "artists", by: "plays", from: null, to: "2026-12-22T00:00:00.000Z", totals: { plays, minutes: MINUTES, artists: 1 }, entries: [{ ...topEntry, plays }] },
        });
      if (path === "/entry") return route.fulfill({ json: { firstPlayedAt: null, link: null, topTracks: [], topArtists: [], share: null } });
      if (path === "/over-time") return route.fulfill({ json: { unit: "day", timeline: [{ start: "2026-10-01", plays, minutes: MINUTES }], clock: { plays: [[plays]], minutes: [[MINUTES]] } } });
      return route.fulfill({ json: { connected: true } });
    }
  );
}

const main = (page: Page) => page.getByRole("main");
const listeningText = /7,391|28,417|\d plays/;

/** Logs out from the lock menu. Only this page's cookie goes, so the login the other specs share still works. */
async function logOut(page: Page) {
  const button = page.getByRole("button", { name: "Log out" });
  await openAdminMenu(page, button);
  await button.click();
  await expect(button).toBeHidden();
}

const pages = [
  { name: "the artist page", path: `/artists/${artist.spotifyID}` },
  { name: "the album page", path: `/albums/${album.spotifyID}` },
  { name: "the Stats page", path: "/stats?view=listening&by=plays" },
  { name: "the albums sorted by plays", path: "/albums?orderBy=plays" },
  { name: "the artists sorted by plays", path: "/artists?orderBy=plays" },
];

for (const { name, path } of pages) {
  test(`logging out clears the listening from ${name}, and the back button doesn't bring it back`, async ({ page }) => {
    await fakeListening(page);
    await page.goto(path);
    await expect(main(page)).toContainText(listeningText);

    await logOut(page);

    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    await expect(main(page)).not.toContainText(listeningText);

    await page.getByRole("link", { name: "Home", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goBack();
    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    await expect(main(page)).not.toContainText(listeningText);
  });
}

test("going back after a logout opens a list that was sorted by plays in its normal order", async ({ page }) => {
  await page.goto("/albums?orderBy=plays");
  await cardLinks(page).first().click();
  await expect(page).toHaveURL(/\/albums\/[A-Za-z0-9]{22}$/);
  await logOut(page);

  await page.goBack();

  await expect(page).toHaveURL(/\/albums$/);
  await expect(cardLinks(page).first()).toBeVisible();
  await expect(main(page)).not.toContainText(/\d plays/);
});

test("an artist page whose listening can't load offers no sort by plays or minutes", async ({ page }) => {
  await page.route(
    url => url.pathname.startsWith("/api/listening/artist/"),
    route => route.fulfill({ status: 500, json: { message: "Internal server error" } })
  );
  await page.goto(`/artists/${artist.spotifyID}`);
  const sorts = main(page).getByRole("button", { name: "Most played" });

  // The request is tried four times before it counts as failed
  await expect(sorts.first()).toBeDisabled();
  await expect(main(page).getByRole("alert")).toBeVisible({ timeout: 20000 });
  await expect(sorts).toHaveCount(0);
});

test("custom dates that can't be used show a message and no numbers", async ({ page }) => {
  await fakeListening(page);
  await page.goto("/stats?view=listening&by=plays&period=custom&from=2026-10-01&to=2026-10-31");
  const charts = main(page).getByRole("heading", { name: /over time|When I listen/ });
  await expect(charts).toHaveCount(2);

  await page.getByLabel("From").fill("2026-11-05");

  await expect(main(page).getByRole("alert")).toBeVisible();
  await expect(main(page)).not.toContainText(listeningText);
  await expect(charts).toHaveCount(0);

  await page.getByLabel("From").fill("2026-10-05");
  await expect(main(page)).toContainText(listeningText);
  await expect(charts).toHaveCount(2);

  await page.getByLabel("To").fill("");
  await expect(main(page).getByRole("alert")).toBeVisible();
  await expect(main(page)).not.toContainText(listeningText);
  await expect(charts).toHaveCount(0);
});

test("the totals, the list and the charts move to new dates together", async ({ page }) => {
  await fakeListening(page, { "2026-10-01": 1111, "2026-10-05": 5555 });
  const held: (() => void)[] = [];
  await page.goto("/stats?view=listening&by=plays&period=custom&from=2026-10-01&to=2026-10-31");
  await expect(main(page).getByText(/^Busiest:/)).toContainText("1,111");
  for (const path of ["/api/listening/top", "/api/listening/over-time"]) {
    await page.route(
      url => url.pathname === path,
      async route => {
        await new Promise<void>(resolve => held.push(resolve));
        await route.fallback();
      }
    );
  }

  await page.getByLabel("From").fill("2026-10-05");
  await expect.poll(() => held.length).toBe(1);

  // The last list stays while the next loads, under its own dates
  await expect(main(page)).toContainText("1,111");
  await expect(main(page)).toContainText("from 1 October 2026");
  await expect(main(page)).not.toContainText("from 5 October 2026");

  held[0]();
  await expect(main(page)).toContainText("from 5 October 2026");
  await expect.poll(() => held.length).toBe(2);
  await expect(main(page)).not.toContainText("1,111");

  held[1]();
  await expect(main(page).getByText(/^Busiest:/)).toContainText("5,555");
});

test("each chart is one Tab stop with arrow keys inside it, and the totals are read out", async ({ page }) => {
  await fakeListening(page);
  const week = Array.from({ length: 7 }, (_, weekday) => Array.from({ length: 24 }, (_, hour) => weekday * 24 + hour));
  const timeline = ["2026-10-01", "2026-10-02", "2026-10-03"].map(start => ({ start, plays: PLAYS, minutes: MINUTES }));
  await page.route(
    url => url.pathname === "/api/listening/over-time",
    route => route.fulfill({ json: { unit: "day", timeline, clock: { plays: week, minutes: week } } })
  );
  await page.goto("/stats?view=listening&by=plays");
  await expect(page.locator("main + [role=status]")).toHaveText("Artists: 7,391 plays by 1 artist in the last 4 weeks");
  const bars = page.getByRole("grid", { name: "Plays by day" }).getByRole("gridcell");
  const clock = page.getByRole("grid", { name: "Plays by weekday and hour" }).getByRole("gridcell");
  await expect(clock).toHaveCount(168);

  await bars.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(bars.nth(1)).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(clock.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(clock.nth(25)).toBeFocused();
  await expect(main(page).getByText("Tuesdays at 1am: 25 plays")).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(clock.and(page.locator(":focus"))).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(clock.nth(25)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(bars.nth(1)).toBeFocused();
});
