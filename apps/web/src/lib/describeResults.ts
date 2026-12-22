interface ResultsDescription {
  count: number;
  /** One of the things listed, such as "album" */
  noun: string;
  search?: string;
  /** The names of the genres the list is filtered by */
  genres?: string[];
}

/** A list's results in words for a screen reader, such as "12 albums in Jazz, Soul matching blue". */
export function describeResults({ count, noun, search = "", genres = [] }: ResultsDescription): string {
  const amount = count === 0 ? `No ${noun}s` : `${count.toLocaleString("en-GB")} ${noun}${count === 1 ? "" : "s"}`;
  const inGenres = genres.length > 0 ? ` in ${genres.join(", ")}` : "";
  const matching = search === "" ? "" : ` matching ${search}`;
  return `${amount}${inGenres}${matching}`;
}
