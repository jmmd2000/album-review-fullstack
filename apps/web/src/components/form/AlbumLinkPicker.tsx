import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Toolbar } from "@base-ui/react/toolbar";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { client, handle } from "@/lib/client";
import { queryKeys } from "@/lib/queryKeys";
import { describeResults } from "@/lib/describeResults";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import field from "@/styles/field.module.css";
import styles from "./AlbumLinkPicker.module.css";

import type { RefObject } from "react";
import type { DisplayAlbum } from "@shared/types";

/** The most albums the picker lists */
const RESULT_LIMIT = 6;

interface AlbumLinkPickerProps {
  /** The text to link, or null while the picker is closed */
  selectedText: string | null;
  /** Asks to open the picker. The caller opens it only when there is text selected. */
  onOpenRequest: () => void;
  onClose: () => void;
  onPick: (album: DisplayAlbum) => void;
  /** Where the focus goes when the picker closes */
  returnFocusTo: RefObject<HTMLElement | null>;
}

/** The review toolbar's Album button, which has to be inside a Toolbar.Root. It opens a search of reviewed albums, and picking one links the selected text to it. */
export function AlbumLinkPicker({ selectedText, onOpenRequest, onClose, onPick, returnFocusTo }: AlbumLinkPickerProps) {
  return (
    <Popover.Root open={selectedText !== null} onOpenChange={open => (open ? onOpenRequest() : onClose())}>
      <Toolbar.Button render={<Popover.Trigger className={styles.trigger} />}>Album</Toolbar.Button>
      <Popover.Portal>
        <Popover.Positioner className={styles.positioner} side="bottom" align="start" sideOffset={8}>
          <Popover.Popup className={styles.popup} finalFocus={returnFocusTo}>
            {selectedText !== null && <AlbumSearch initialText={selectedText} onPick={onPick} />}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface AlbumSearchProps {
  initialText: string;
  onPick: (album: DisplayAlbum) => void;
}

function AlbumSearch({ initialText, onPick }: AlbumSearchProps) {
  const [text, setText] = useState(initialText.trim());
  const search = useDebouncedValue(text.trim(), 150);
  const results = useQuery({
    queryKey: queryKeys.albums.list({ search }),
    queryFn: () => handle(client.api.albums.$get({ query: { search } })),
    enabled: search !== "",
    placeholderData: keepPreviousData,
  });
  const albums = text.trim() === "" ? [] : (results.data?.albums ?? []).slice(0, RESULT_LIMIT);
  // The list keeps the last albums while the next ones load, so this says whether they are for the current text
  const isSettled = results.isSuccess && !results.isPlaceholderData && search !== "" && search === text.trim();

  function getStatus(): string | null {
    if (results.isError) return "The search isn't working. Try again.";
    if (isSettled && albums.length === 0) return "No reviewed album matches that.";
    return null;
  }
  const status = getStatus();
  useAnnouncement(status ?? (isSettled ? describeResults({ count: albums.length, noun: "album" }) : null), { onArrival: true });

  return (
    <div className={styles.search}>
      <input
        className={`${field.field} ${styles.input}`}
        type="search"
        aria-label="Search reviewed albums"
        placeholder="Search reviewed albums"
        value={text}
        autoFocus
        onChange={event => setText(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && albums[0]) {
            event.preventDefault();
            onPick(albums[0]);
          }
        }}
      />
      {albums.length > 0 && (
        <ul className={styles.results}>
          {albums.map(album => {
            const thumbnail = album.imageURLs.at(-1);
            return (
              <li key={album.spotifyID}>
                <button type="button" className={styles.result} onClick={() => onPick(album)}>
                  {thumbnail ? <img src={thumbnail.url} alt="" width={36} height={36} /> : <span />}
                  <span className={styles.resultText}>
                    <b>{album.name}</b>
                    <span>
                      {album.artistName}, {album.releaseYear}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {status && <p className={styles.status}>{status}</p>}
    </div>
  );
}
