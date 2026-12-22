import { useEffect, useRef } from "react";
import { announce } from "@/lib/announcer";

interface UseAnnouncementOptions {
  /** Reads out the first text too, for a part of the page that opens without a page load */
  onArrival?: boolean;
}

/** Has a screen reader read the text out each time it changes. null reads out nothing. */
export function useAnnouncement(text: string | null, { onArrival = false }: UseAnnouncementOptions = {}) {
  const lastText = useRef(onArrival ? null : text);

  useEffect(() => {
    if (lastText.current === text) return;
    lastText.current = text;
    announce(text ?? "");
  }, [text]);

  // The text is about this part of the page, so it goes with it
  useEffect(() => () => announce(""), []);
}
