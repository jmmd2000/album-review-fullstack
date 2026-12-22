import { Fragment, useMemo } from "react";
import { parseReviewContent, REVIEW_RED } from "@shared/helpers/parseReviewContent";
import { AlbumMention } from "@/components/album/AlbumMention";
import styles from "./FormattedText.module.css";

import type { ReactNode } from "react";
import type { FormattedToken } from "@shared/helpers/parseReviewContent";
import type { LinkedAlbum } from "@shared/types";

interface FormattedTextProps {
  text: string;
  /** The reviewed albums the text links to. A link to any other album shows as plain red text. */
  linkedAlbums?: LinkedAlbum[];
}

/**
 * Renders text written with the review marks: bold, italic, underline, colour and album links, alone or inside each other.
 */
export function FormattedText({ text, linkedAlbums = [] }: FormattedTextProps) {
  const tokens = useMemo(() => {
    const clean = text
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return parseReviewContent(clean);
  }, [text]);
  const albumsByID = new Map(linkedAlbums.map(album => [album.spotifyID, album]));

  return <p className={styles.prose}>{renderTokens(tokens, albumsByID)}</p>;
}

function renderTokens(tokens: FormattedToken[], albumsByID: Map<string, LinkedAlbum>): ReactNode {
  return tokens.map((token, index) => {
    if (token.type === "text") return <Fragment key={index}>{token.content}</Fragment>;

    const inside = renderTokens(token.children, albumsByID);
    switch (token.type) {
      case "bold":
        return <strong key={index}>{inside}</strong>;
      case "italic":
        return <em key={index}>{inside}</em>;
      case "underline":
        return <u key={index}>{inside}</u>;
      case "colored":
        if (token.color.toLowerCase() === REVIEW_RED) {
          return (
            <span key={index} className={styles.albumName}>
              {inside}
            </span>
          );
        }
        return (
          <span key={index} style={{ color: token.color }}>
            {inside}
          </span>
        );
      case "album": {
        const album = albumsByID.get(token.spotifyID);
        if (!album) {
          return (
            <span key={index} className={styles.albumName}>
              {inside}
            </span>
          );
        }
        return (
          <AlbumMention key={index} album={album}>
            {inside}
          </AlbumMention>
        );
      }
    }
  });
}
