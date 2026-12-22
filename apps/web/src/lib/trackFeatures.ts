interface Feature {
  name: string;
}

/** "Song (feat. X)" or "Song [feat. X]" */
const BRACKETED_CREDIT = /\s*[([](?:feat\.?|ft\.|featuring)\s+([^)\]]+)[)\]]$/i;
/** "Song (with X)", which can also be part of the title, as in "Dance (with you)" */
const WITH_CREDIT = /\s*[([]with\s+([^)\]]+)[)\]]$/i;
/** "Song feat. X" or "Song - feat. X" */
const TRAILING_CREDIT = /\s+(?:-\s+)?(?:feat\.?|ft\.|featuring)\s+(.+)$/i;

/** The text's words in lower case, split by single spaces, with a space at each end. */
function spacedWords(text: string): string {
  const words =
    text
      .toLowerCase()
      .replaceAll("’", "'")
      .match(/[\p{L}\p{M}\p{N}']+/gu) ?? [];
  return ` ${words.join(" ")} `;
}

/** Whether the text has the artist's name in it as whole words, so "Ty" isn't found in "Pretty". The name can have 's after it. */
function namesArtist(text: string, artistName: string): boolean {
  const words = spacedWords(text);
  const name = spacedWords(artistName);
  return words.includes(name) || words.replaceAll("'s ", " ").includes(name);
}

/** Returns the features that the track's title doesn't already name. */
export function extraFeatures(trackName: string, features: Feature[]): Feature[] {
  return features.filter(feature => !namesArtist(trackName, feature.name));
}

/** Finds the feature credit at the end of a track name. "(with X)" is one only when it names a featured artist. */
function findCredit(trackName: string, features: Feature[]): RegExpMatchArray | null {
  const withCredit = trackName.match(WITH_CREDIT);
  if (withCredit && features.some(feature => namesArtist(withCredit[1], feature.name))) return withCredit;
  return trackName.match(BRACKETED_CREDIT) ?? trackName.match(TRAILING_CREDIT);
}

/**
 * Splits a track name into its title and its featured artists
 * It removes a feature credit from the end of the name, then lists the features the title doesn't name.
 * When the track has no feature list, it uses the credit text from the name.
 *
 * @param leaveOut An artist to leave out of the list, such as the artist whose page shows the track
 */
export function splitFeatures(trackName: string, features: Feature[], leaveOut?: string): { title: string; featuring: string[] } {
  const credit = findCredit(trackName, features);
  const title = credit ? trackName.slice(0, credit.index) : trackName;

  if (credit && features.length === 0) return { title, featuring: [credit[1]] };

  const featuring = extraFeatures(title, features)
    .map(feature => feature.name)
    .filter(name => name !== leaveOut);
  return { title, featuring };
}
