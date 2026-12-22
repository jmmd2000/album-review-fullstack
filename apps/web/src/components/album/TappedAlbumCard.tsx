import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { AlbumHoverCard } from "@/components/album/AlbumHoverCard";
import styles from "./TappedAlbumCard.module.css";

import type { ComponentProps } from "react";
import type { CardPlace } from "@/lib/chartCard";

interface TappedAlbumCardProps {
  album: ComponentProps<typeof AlbumHoverCard>["album"] & { spotifyID: string };
  place: CardPlace;
}

/** The card for the album that was tapped on a chart. It links to the album, and takes the focus so a screen reader reads it out. */
export function TappedAlbumCard({ album, place }: TappedAlbumCardProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    linkRef.current?.focus({ preventScroll: true });
  }, [album.spotifyID]);

  return (
    <Link ref={linkRef} to="/albums/$albumID" params={{ albumID: album.spotifyID }} className={styles.card} style={place}>
      <AlbumHoverCard album={album} />
    </Link>
  );
}
