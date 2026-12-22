import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { morphProps } from "@/lib/coverMorph";
import { ScoreDisplay } from "@/components/ui/ScoreDisplay";
import styles from "./AlbumHeading.module.css";

import type { CSSProperties } from "react";
import type { Jsonified, ReviewedAlbum, ReviewedArtist } from "@shared/types";

interface AlbumHeadingProps {
  album: Jsonified<ReviewedAlbum>;
  artists: Jsonified<ReviewedArtist>[];
}

/** The length of the longest part of a title that can't break onto two lines. */
function longestWordLength(title: string): number {
  return Math.max(...title.split(/[\s-]+/).map(word => word.length));
}

/** The album's title and artists, with the score on their right. */
export function AlbumHeading({ album, artists }: AlbumHeadingProps) {
  const photoArtist = artists[0];
  const photo = photoArtist?.imageURLs.at(-1);
  const titleStyle = { "--longest-word": longestWordLength(album.name) } as CSSProperties;

  return (
    <div className={styles.heading}>
      <div className={styles.titleSpace}>
        <h1 className={styles.title} style={titleStyle}>
          {album.name}
        </h1>
      </div>

      <div className={styles.score}>
        <ScoreDisplay key={album.spotifyID} score={album.finalScore} arriveFor={album.spotifyID} />
      </div>

      <p className={styles.byline}>
        {photo && <img src={photo.url} alt="" width={34} height={34} {...morphProps("artist", photoArtist.spotifyID)} />}
        <span>
          {artists.length > 0
            ? artists.map((artist, index) => (
                <Fragment key={artist.spotifyID}>
                  {index > 0 && ", "}
                  <Link to="/artists/$artistID" params={{ artistID: artist.spotifyID }}>
                    {artist.name}
                  </Link>
                </Fragment>
              ))
            : album.artistName}
        </span>
      </p>
    </div>
  );
}
