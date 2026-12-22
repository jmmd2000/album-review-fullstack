import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ratingTiers, scoreTier } from "@shared/helpers/ratingTiers";
import { placeCard } from "@/lib/chartCard";
import { tierColourVar } from "@/lib/tierColours";
import { useTappedAlbum } from "@/hooks/useTappedAlbum";
import { AlbumHoverCard } from "@/components/album/AlbumHoverCard";
import { TappedAlbumCard } from "@/components/album/TappedAlbumCard";
import tap from "@/styles/tapArea.module.css";
import styles from "./AlbumDots.module.css";

import type { CSSProperties } from "react";
import type { CardPlace } from "@/lib/chartCard";
import type { TierLabel } from "@shared/helpers/ratingTiers";
import type { StatsAlbum } from "@shared/types";

/** Terrible to Perfect, one tenth of the chart each */
const scoredTiers = ratingTiers.filter(tier => tier.label !== "Unrated");

interface Tooltip {
  album: StatsAlbum;
  place: CardPlace;
}

interface AlbumDotsProps {
  /** The albums, lowest score first */
  albums: StatsAlbum[];
  /** The IDs of the albums the filters pick. The rest fade back. */
  matchingIDs: Set<string>;
}

/**
 * Every album as a dot in its tier colour. Each tier's albums stack in that tier's tenth of the width,
 * from the bottom up and lowest score first, so a stack's height is how many albums landed in the tier.
 * Hovering or focusing a dot shows the album in a tooltip. On a touch screen, a tap shows the nearest album as a card to open.
 */
export function AlbumDots({ albums, matchingIDs }: AlbumDotsProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const { tapped, onClickCapture } = useTappedAlbum(plotRef, albums);

  const showTooltip = (album: StatsAlbum, dot: HTMLElement) => {
    if (plotRef.current) setTooltip({ album, place: placeCard(plotRef.current, dot) });
  };
  const hideTooltip = () => setTooltip(null);

  return (
    <div ref={plotRef} className={styles.plot}>
      <div className={styles.columns} onClickCapture={onClickCapture}>
        {scoredTiers.map((tier, tierIndex) => (
          <ul key={tier.label} className={styles.column} style={{ "--tier-index": tierIndex } as CSSProperties} aria-label={`${tier.label}, ${tier.range[0]} to ${tier.range[1]}`}>
            {albums
              .filter(album => scoreTier(album.finalScore) === tier.label)
              .map((album, order) => (
                <li key={album.spotifyID} style={{ "--order": order } as CSSProperties}>
                  <Link
                    to="/albums/$albumID"
                    params={{ albumID: album.spotifyID }}
                    className={`${styles.dot} ${tap.tapArea} ${matchingIDs.has(album.spotifyID) ? "" : styles.dim}`}
                    style={tierStyle(tier.label)}
                    data-album={album.spotifyID}
                    aria-label={`${album.name} by ${album.artistName}, ${Math.ceil(album.finalScore)}`}
                    onMouseEnter={event => showTooltip(album, event.currentTarget)}
                    onFocus={event => showTooltip(album, event.currentTarget)}
                    onMouseLeave={hideTooltip}
                    onBlur={hideTooltip}
                  />
                </li>
              ))}
          </ul>
        ))}
      </div>

      <div className={styles.ruler} aria-hidden="true">
        {scoredTiers.map(tier => (
          <span key={tier.label} style={tierStyle(tier.label)} title={`${tier.range[0]} to ${tier.range[1]}`}>
            {tier.label}
          </span>
        ))}
      </div>

      {tapped && <TappedAlbumCard album={tapped.album} place={tapped.place} />}
      {tooltip && !tapped && (
        <div className={styles.tooltip} style={tooltip.place} aria-hidden="true">
          <AlbumHoverCard album={tooltip.album} />
        </div>
      )}
    </div>
  );
}

function tierStyle(tier: TierLabel): CSSProperties {
  return { "--tier": tierColourVar(tier) } as CSSProperties;
}
