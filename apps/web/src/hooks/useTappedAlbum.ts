import { useState } from "react";
import { useDismiss } from "@/hooks/useDismiss";
import { placeCard } from "@/lib/chartCard";
import { areCrowded, findTappedPoint } from "@/lib/tappedPoint";

import type { MouseEvent, RefObject } from "react";
import type { CardPlace } from "@/lib/chartCard";

const centreOf = (element: HTMLElement) => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/**
 * Lets a finger pick an album from a chart whose links are too small or too close together to tap. A tap finds the
 * nearest link and returns its album, for the chart to show as a card that links to it. A tap outside the chart clears it.
 * A mouse, a keyboard, and a chart with room for every link open the album straight away.
 *
 * @param chartRef The element the card is placed in.
 * @param albums The albums, by the ID each chart link has in `data-album`.
 */
export function useTappedAlbum<Album extends { spotifyID: string }>(chartRef: RefObject<HTMLElement | null>, albums: Album[]) {
  const [tapped, setTapped] = useState<{ album: Album; place: CardPlace } | null>(null);
  useDismiss(chartRef, () => setTapped(null));

  /** For the element around the links, in the capture phase, so it runs before a link opens its page */
  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    const isKeyboardPress = event.detail === 0;
    if (isKeyboardPress || !chartRef.current || !window.matchMedia("(pointer: coarse)").matches) return;

    const links = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-album]")];
    const centres = links.map(centreOf);
    if (!areCrowded(centres)) return;

    event.preventDefault();
    event.stopPropagation();
    const position = findTappedPoint(centres, { x: event.clientX, y: event.clientY });
    const link = position === null ? undefined : links[position];
    const album = albums.find(candidate => candidate.spotifyID === link?.dataset.album);
    setTapped(link && album ? { album, place: placeCard(chartRef.current, link) } : null);
  };

  return { tapped, onClickCapture };
}
