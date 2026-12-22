import { test, expect } from "@playwright/test";
import { cardLinks } from "../helpers";

for (const list of ["albums", "artists"]) {
  test(`a page number past the end of the ${list} leads back to the last page, with the same sort`, async ({ page }) => {
    await page.goto(`/${list}?page=9&orderBy=name&order=asc`);
    await expect(cardLinks(page)).toHaveCount(0);

    await page.getByRole("main").getByRole("link", { name: "Last page" }).click();

    await expect(page).toHaveURL(new RegExp(`/${list}\\?orderBy=name&order=asc$`));
    await expect(cardLinks(page).first()).toBeVisible();
  });
}
