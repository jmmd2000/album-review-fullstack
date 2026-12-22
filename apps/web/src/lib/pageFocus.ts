import { deepEqual } from "@tanstack/react-router";
import type { ParsedLocation } from "@tanstack/react-router";

type PageLocation = Pick<ParsedLocation, "pathname" | "search">;

/**
 * Whether going from one location to the next opens another page: another path, or another page of the same list.
 * A search, a sort or a filter can reset the page number too, and those don't count.
 */
export function opensAnotherPage(from: PageLocation | undefined, to: PageLocation): boolean {
  if (!from) return false;
  if (from.pathname !== to.pathname) return true;

  const { page: fromPage, ...fromSearch } = from.search as Record<string, unknown>;
  const { page: toPage, ...toSearch } = to.search as Record<string, unknown>;
  return fromPage !== toPage && deepEqual(fromSearch, toSearch);
}

/** Moves the focus to the page's heading, without scrolling to it. A page with no heading gives it to the main element. */
export function focusPageHeading() {
  const target = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main");
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
