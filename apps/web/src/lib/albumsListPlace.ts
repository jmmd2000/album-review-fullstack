import type { ParsedLocation } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** The scroll position this page opens at, saved under another history entry's key */
    scrollKey?: string;
  }
}

interface AlbumsListPlace {
  /** The list's page number, sort and filters */
  search: ParsedLocation["search"];
  scrollKey: string;
}

let place: AlbumsListPlace | null = null;

/** The key a page's scroll position is saved under. */
export function scrollKeyFor(location: ParsedLocation): string {
  return location.state.scrollKey ?? location.state.__TSR_key ?? location.href;
}

/**
 * Remembers where the visitor was in the albums list when they open an album from it.
 * The place lasts while they stay on album and artist pages. Any other page forgets it.
 * The router calls this at the start of every page change.
 */
export function trackAlbumsListPlace(fromLocation: ParsedLocation | undefined, toLocation: ParsedLocation) {
  if (!/^\/(albums|artists)\/./.test(toLocation.pathname)) {
    place = null;
    return;
  }
  if (fromLocation?.pathname === "/albums") place = { search: fromLocation.search, scrollKey: scrollKeyFor(fromLocation) };
}

/** The place in the albums list to go back to, or null when the visitor didn't come from the list. */
export function albumsListPlace(): AlbumsListPlace | null {
  return place;
}
