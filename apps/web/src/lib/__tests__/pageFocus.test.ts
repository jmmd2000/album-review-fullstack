import { describe, expect, it } from "vitest";
import { opensAnotherPage } from "@/lib/pageFocus";

const albums = (search: Record<string, unknown>) => ({ pathname: "/albums", search });

describe("opensAnotherPage", () => {
  it("counts another path, and another page of the same list", () => {
    expect(opensAnotherPage(albums({}), { pathname: "/artists", search: {} })).toBe(true);
    expect(opensAnotherPage(albums({ search: "blue", page: 1 }), albums({ search: "blue", page: 2 }))).toBe(true);
    expect(opensAnotherPage(albums({ page: 2 }), albums({}))).toBe(true);
  });

  it("doesn't count a search or a sort, even when it goes back to page one", () => {
    expect(opensAnotherPage(albums({ page: 3 }), albums({ page: 1, search: "blue" }))).toBe(false);
    expect(opensAnotherPage(albums({ page: 3, orderBy: "name" }), albums({ page: 1, orderBy: "finalScore" }))).toBe(false);
  });

  it("doesn't count the first page of a visit", () => {
    expect(opensAnotherPage(undefined, albums({}))).toBe(false);
  });
});
