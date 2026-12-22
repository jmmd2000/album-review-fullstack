import { Link } from "@tanstack/react-router";
import { reviewedDate, shortRuntime, ukReleaseDate } from "@/lib/albumFacts";
import { describeMinutes, describePlays } from "@/lib/listening";
import tap from "@/styles/tapArea.module.css";
import styles from "./AlbumFacts.module.css";

import type { Genre, Jsonified, ReviewedAlbum } from "@shared/types";

interface AlbumFactsProps {
  album: Jsonified<ReviewedAlbum>;
  genres: Jsonified<Genre>[];
  /** The admin's all-time plays and minutes of the album and their first play, null while they load. Visitors get none. */
  listening?: { plays: number | null; minutes: number | null; firstPlayedAt: string | null };
}

const firstPlayDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Dublin" });

/**
 * The album's release date, length, review date and genres.
 * The admin also sees their plays, minutes and first play, on a line under the dates.
 */
export function AlbumFacts({ album, genres, listening }: AlbumFactsProps) {
  return (
    <>
      <p className={styles.facts}>
        <span>Released {ukReleaseDate(album.releaseDate)}</span>
        <span>{shortRuntime(album.runtime)}</span>
        <span>Reviewed {reviewedDate(album.createdAt)}</span>
      </p>

      {listening && (
        <p className={`${styles.facts} ${styles.listening}`}>
          <span>{listening.plays === null ? "– plays" : describePlays(listening.plays)}</span>
          <span>{listening.minutes === null ? "– minutes" : describeMinutes(listening.minutes)}</span>
          {(listening.plays === null || listening.firstPlayedAt) && <span className={styles.firstPlayed}>First played {listening.firstPlayedAt ? firstPlayDate(listening.firstPlayedAt) : "–"}</span>}
        </p>
      )}

      {genres.length > 0 && (
        <ul className={styles.genres}>
          {genres.map(genre => (
            <li key={genre.slug}>
              <Link to="/albums" search={{ genres: genre.slug }} className={tap.tapArea}>
                {genre.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
