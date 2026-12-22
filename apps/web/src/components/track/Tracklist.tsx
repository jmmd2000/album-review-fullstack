import { scoreTier } from "@shared/helpers/ratingTiers";
import { formatDuration } from "@shared/helpers/formatDuration";
import { splitFeatures } from "@/lib/trackFeatures";
import { describePlays } from "@/lib/listening";
import { tierTextVar } from "@/lib/tierColours";
import { PickWord } from "@/components/track/PickWord";
import styles from "./Tracklist.module.css";

import type { DisplayTrack } from "@shared/types";

interface TracklistProps {
  tracks: DisplayTrack[];
  /** The admin's plays of each track by Spotify ID, or null while they load. Visitors get none, and see no plays column. */
  plays?: Record<string, number> | null;
}

/** An album's tracks in album order, one line each, with the rating as its tier word in the tier's colour. */
export function Tracklist({ tracks, plays }: TracklistProps) {
  return (
    <section aria-labelledby="tracklist-heading">
      <h2 id="tracklist-heading" className={styles.heading}>
        {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
      </h2>
      <ol className={styles.list}>
        {tracks.map((track, index) => (
          <TrackRow key={track.spotifyID} track={track} position={index + 1} plays={plays === undefined ? undefined : (plays?.[track.spotifyID] ?? null)} />
        ))}
      </ol>
    </section>
  );
}

interface TrackRowProps {
  track: DisplayTrack;
  position: number;
  plays?: number | null;
}

function TrackRow({ track, position, plays }: TrackRowProps) {
  // Track ratings are stored on a 1-10 scale, so scale to 0-100 for the tier.
  const rating = track.rating ?? 0;
  const tier = rating > 0 ? scoreTier(rating * 10) : "Unrated";
  const { title, featuring } = splitFeatures(track.name, track.features);
  const credit = featuring.length > 0 ? `feat. ${featuring.join(", ")}` : "";
  const fullName = credit ? `${title} ${credit}` : title;

  return (
    <li className={plays === undefined ? styles.row : `${styles.row} ${styles.withPlays}`}>
      <span className={styles.number}>{position}</span>
      <span className={styles.name}>
        <span className={styles.title} title={fullName}>
          {title}
          {credit && <span className={styles.features}> {credit}</span>}
        </span>
        {track.pick && <PickWord pick={track.pick} />}
      </span>
      {plays !== undefined && <span className={styles.plays}>{plays === null ? "–" : describePlays(plays)}</span>}
      <span className={styles.duration}>{formatDuration(track.duration, "short")}</span>
      <span className={styles.tier} style={{ color: tierTextVar(tier) }}>
        {tier}
      </span>
    </li>
  );
}
