interface Mark {
  /** The words inside the mark, without the marks inside it */
  content: string;
  /** What the mark holds: text, and any marks inside it */
  children: FormattedToken[];
}

/**
 * Token types for formatted review content
 */
export type FormattedToken =
  | { type: "text"; content: string }
  | ({ type: "bold" } & Mark)
  | ({ type: "italic" } & Mark)
  | ({ type: "underline" } & Mark)
  | ({ type: "colored"; color: string } & Mark)
  | ({ type: "album"; spotifyID: string } & Mark);

/** The red that marks an album name with no link. The web app shows it in a shade that suits the theme. */
export const REVIEW_RED = "#fb2c36";

// Each pattern below matches one whole mark, with any marks inside it. [^] is any character, line breaks included.

const COLOUR_START = "\\{color:#[a-fA-F0-9]{6}\\}";
const NOT_COLOUR_CODE = `(?!${COLOUR_START}|\\{color\\})[^]`;
const INNER_COLOUR = `${COLOUR_START}(?:${NOT_COLOUR_CODE})+\\{color\\}`;
/** {color:#fb2c36}text{color}, which can hold another colour */
const COLOUR = `${COLOUR_START}(?:${NOT_COLOUR_CODE}|${INNER_COLOUR})+\\{color\\}`;

const ALBUM_START = "\\{album:[A-Za-z0-9]{22}\\}";
/** {album:<spotifyID>}text{album}. A link can't hold another link. */
const ALBUM = `${ALBUM_START}(?:(?!${ALBUM_START}|\\{album\\})[^])+\\{album\\}`;

// A colour or an album link inside bold, italic or underline is taken whole, so an asterisk in an album's name doesn't end the mark around it
const COLOUR_OR_ALBUM = `(?:${COLOUR}|${ALBUM})`;
const NOT_ASTERISK = `(?:${COLOUR_OR_ALBUM}|(?!${COLOUR_OR_ALBUM})[^*])`;

/** **text**, which can hold italics. A space after the inner asterisk means it closes a mark rather than opening one. */
const BOLD = `\\*\\*(?:${NOT_ASTERISK}|\\*(?!\\s)${NOT_ASTERISK}+\\*)+\\*\\*`;
/** *text*, which can hold bold. It doesn't end on the first asterisk of a bold mark. */
const ITALIC = `\\*(?:${NOT_ASTERISK}|\\*\\*${NOT_ASTERISK}+\\*\\*)+\\*(?!\\*${NOT_ASTERISK}+\\*\\*)`;
/** __text__ */
const UNDERLINE = `__(?!_)(?:${COLOUR_OR_ALBUM}|(?!${COLOUR_OR_ALBUM}|__)[^])+__`;

// Bold is before italic, so ** isn't read as the start of italics
const MARKS = new RegExp(`(?<bold>${BOLD})|(?<italic>${ITALIC})|(?<underline>${UNDERLINE})|(?<colour>${COLOUR})|(?<album>${ALBUM})`, "g");

/** Turns one match of MARKS into its token. */
function toToken(match: RegExpExecArray): FormattedToken {
  const mark = match[0];
  if (match.groups?.bold) return { type: "bold", ...readInside(mark, 2, 2) };
  if (match.groups?.italic) return { type: "italic", ...readInside(mark, 1, 1) };
  if (match.groups?.underline) return { type: "underline", ...readInside(mark, 2, 2) };

  // The start code is {color:<value>} or {album:<value>}
  const startCode = mark.slice(0, mark.indexOf("}") + 1);
  const value = startCode.slice(startCode.indexOf(":") + 1, -1);
  if (match.groups?.colour) return { type: "colored", color: value, ...readInside(mark, startCode.length, "{color}".length) };
  return { type: "album", spotifyID: value, ...readInside(mark, startCode.length, "{album}".length) };
}

/** Reads what a mark holds, leaving out its start and end codes. */
function readInside(mark: string, startLength: number, endLength: number): Mark {
  const children = parseReviewContent(mark.slice(startLength, mark.length - endLength));
  return { content: children.map(child => child.content).join(""), children };
}

/**
 * Parses markdown-style formatted text into structured tokens.
 * Supports these marks, and one inside another:
 * - **bold** for bold text
 * - *italic* for italic text
 * - __underline__ for underlined text
 * - {color:#fb2c36}text{color} for colored text
 * - {album:<spotifyID>}text{album} for a link to an album
 *
 * A mark that isn't closed stays in the text as typed.
 *
 * @param text The text to parse
 * @returns Array of formatted tokens
 */
export function parseReviewContent(text: string): FormattedToken[] {
  const tokens: FormattedToken[] = [];
  let lastEnd = 0;

  for (const match of text.matchAll(MARKS)) {
    if (lastEnd < match.index) tokens.push({ type: "text", content: text.slice(lastEnd, match.index) });
    tokens.push(toToken(match));
    lastEnd = match.index + match[0].length;
  }

  if (lastEnd < text.length) tokens.push({ type: "text", content: text.slice(lastEnd) });
  return tokens;
}

function albumIDsIn(tokens: FormattedToken[]): string[] {
  return tokens.flatMap(token => {
    if (token.type === "text") return [];
    if (token.type === "album") return [token.spotifyID];
    return albumIDsIn(token.children);
  });
}

/**
 * Finds the albums a review links to with {album:<spotifyID>} marks.
 * @returns Each linked album's Spotify ID once, in the order they first appear.
 */
export function findLinkedAlbumIDs(text: string): string[] {
  return [...new Set(albumIDsIn(parseReviewContent(text)))];
}
