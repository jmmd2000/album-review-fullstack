import { parseReviewContent } from "./parseReviewContent";

/** Link previews cut descriptions at about this many characters */
const MAX_LENGTH = 155;
/** Colour and album codes left over when a mark isn't closed */
const LEFTOVER_CODES = /\{(?:color(?::#[a-fA-F0-9]{6})?|album(?::[A-Za-z0-9]{22})?)\}/g;

/**
 * Bold, italics or underline that started inside another mark and ended outside it, so the parser left both ends as text.
 * The ends have to sit at the edges of words, so the asterisks in "5* record" and "F*CK LOVE" stay.
 */
const CROSSED_MARKS = /(?<![^\s("'“‘])(\*\*|\*|__)(?=[^\s*_])([^]+?)(?<=[^\s*_])\1(?![\p{L}\p{N}*_])/gu;

/** The end of a word that a full stop shortens: a title, a credit, or a single letter as in "J. Cole" and "e.g." */
const ABBREVIATION = "(?<![\\p{L}\\p{N}'’])(?:Dr|Mr|Mrs|Ms|St|Jr|Sr|Prof|vs|feat|ft|vol|pt|\\p{L})";
/** A sentence ends at ., ! or ?, with any closing quotes or brackets, before a space or the end of the text. An abbreviation's full stop doesn't end it. */
const FIRST_SENTENCE = new RegExp(`^.+?(?:[!?]|(?<!${ABBREVIATION})\\.)[.!?]*["'”’)]*(?=\\s|$)`, "iu");

/** The review's words without its formatting marks, with line breaks and extra spaces made single spaces. */
export function reviewPlainText(text: string): string {
  return parseReviewContent(text)
    .map(token => token.content)
    .join("")
    .replace(LEFTOVER_CODES, "")
    .replace(CROSSED_MARKS, "$2")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The first sentence of a review as plain text, for an album page's share description.
 * A sentence longer than 155 characters is cut at the last whole word, with an ellipsis.
 * @returns The share text, or an empty string when the review has no text.
 */
export function reviewShareText(text: string): string {
  const plain = reviewPlainText(text);
  const sentence = plain.match(FIRST_SENTENCE)?.[0] ?? plain;
  if (sentence.length <= MAX_LENGTH) return sentence;

  const cut = sentence.slice(0, MAX_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}
