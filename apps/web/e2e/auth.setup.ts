import path from "path";
import { fileURLToPath } from "url";
import { expect, test as setup } from "@playwright/test";
import { submitPassword } from "./helpers";

// Logs in once per run and saves the session for the mutation specs
setup("save an admin session", async ({ page }) => {
  await page.goto("/login");
  await submitPassword(page);
  await expect(page).toHaveURL(/\/$/);
  await page.context().storageState({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".auth/admin.json") });
});
