import { describe, expect, it } from "vitest";
import { safeReturnPath } from "@/lib/returnPath";

describe("safeReturnPath", () => {
  it.each(["/", "/settings", "/search?query=a%20%26%20b", "/bookmarks?page=2&search=geese#top", "/albums/3HHNR44YbP7XogMVwzbodx/create", "/search?query=https://example.com"])("keeps %s", path => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    undefined,
    "",
    "settings",
    "https://example.com",
    "https:/example.com",
    "javascript:alert(1)",
    " /settings",
    "//example.com",
    "///example.com",
    "/\\example.com",
    "\\\\example.com",
    "/.//example.com",
    "/settings/..//example.com",
    "/\t/example.com",
    "/\n/example.com",
    "/settings\u0000",
    "/settings\u007f",
  ])("gives the home page for %j", path => {
    expect(safeReturnPath(path)).toBe("/");
  });

  it.each(["/login", "/login/", "/LOGIN", "/login?returnTo=/settings", "/login#top", "/settings/../login"])("gives the home page for the login page as %s", path => {
    expect(safeReturnPath(path)).toBe("/");
  });
});
