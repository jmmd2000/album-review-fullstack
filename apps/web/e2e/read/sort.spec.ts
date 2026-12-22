import { test, expect, type Page } from "@playwright/test";
import { openSortMenu, waitForHydration } from "../helpers";

const menu = (page: Page) => page.getByRole("menu");
const option = (page: Page, name: string) => page.getByRole("menuitemradio", { name, exact: true });
const reverse = (page: Page) => page.getByRole("menuitemcheckbox", { name: "Reverse" });

test("picking a sort closes the menu, and starts on the first page in the sort's own order", async ({ page }) => {
  await page.goto("/albums?orderBy=releaseYear&order=asc&page=2");
  await waitForHydration(page);
  await openSortMenu(page);
  await expect(reverse(page)).toBeChecked();

  await option(page, "Score").click();

  await expect(page).toHaveURL(/\/albums\?orderBy=finalScore$/);
  await expect(menu(page)).toBeHidden();
  await expect(page.getByRole("button", { name: /^Sort,/ })).toBeFocused();
  await openSortMenu(page);
  await expect(reverse(page)).not.toBeChecked();
});

// Each sort's address in its own order, then reversed. The page's normal sort and "desc" stay out of the address.
const sorts = [
  { kind: "the page's normal sort", own: "/albums", reversed: "/albums?order=asc" },
  { kind: "a sort that starts with the highest", own: "/albums?orderBy=finalScore", reversed: "/albums?orderBy=finalScore&order=asc" },
  { kind: "a sort that starts with the lowest", own: "/albums?orderBy=name&order=asc", reversed: "/albums?orderBy=name" },
];

for (const { kind, own, reversed } of sorts) {
  test(`Reverse flips ${kind} from the first page, and keeps the menu open`, async ({ page, baseURL }) => {
    await page.goto(`${own}${own.includes("?") ? "&" : "?"}page=2`);
    await waitForHydration(page);
    await openSortMenu(page);
    await expect(reverse(page)).not.toBeChecked();

    await reverse(page).click();
    await expect(page).toHaveURL(`${baseURL}${reversed}`);
    await expect(reverse(page)).toBeChecked();
    await expect(menu(page)).toBeVisible();

    await reverse(page).click();
    await expect(page).toHaveURL(`${baseURL}${own}`);
    await expect(reverse(page)).not.toBeChecked();
  });
}

for (const list of ["albums", "artists"]) {
  test(`a visitor's sort menu on the ${list} never offers plays or minutes`, async ({ page }) => {
    let answerStatus = () => {};
    const held = new Promise<void>(resolve => (answerStatus = resolve));
    await page.route(
      url => url.pathname === "/api/auth/status",
      async route => {
        await held;
        await route.continue();
      }
    );
    await page.goto(`/${list}`);
    await waitForHydration(page);
    await openSortMenu(page);
    const listeningSorts = page.getByRole("menuitemradio", { name: /Plays|Minutes/ });
    await expect(option(page, "Score")).toBeVisible();
    await expect(listeningSorts).toHaveCount(0);

    const answered = page.waitForResponse(response => response.url().endsWith("/api/auth/status"));
    answerStatus();
    await answered;
    await expect(listeningSorts).toHaveCount(0);
  });
}
