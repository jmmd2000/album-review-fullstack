import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { client, handleVoid } from "@/lib/client";
import { queryKeys } from "@/lib/queryKeys";
import { toast } from "@/lib/toast";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import { IconButton } from "@/components/ui/IconButton";
import styles from "./BookmarkButton.module.css";

import type { InfiniteData } from "@tanstack/react-query";
import type { DisplayAlbum, SearchAlbumsPage } from "@shared/types";

interface BookmarkButtonProps {
  album: DisplayAlbum;
  bookmarked: boolean;
}

/**
 * Adds an album to the bookmarks or removes it. The button shows the new state at once.
 * If the request fails, it goes back to the old state and shows a toast.
 */
export function BookmarkButton({ album, bookmarked }: BookmarkButtonProps) {
  const queryClient = useQueryClient();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useFocusAfterRemoval(buttonRef);

  const toggle = useMutation({
    mutationFn: (next: boolean) =>
      next
        ? handleVoid(client.api.bookmarks[":albumID"].add.$post({ param: { albumID: album.spotifyID }, json: album }))
        : handleVoid(client.api.bookmarks[":albumID"].remove.$delete({ param: { albumID: album.spotifyID } })),
    onSuccess: (_result, next) => {
      queryClient.setQueriesData<InfiniteData<SearchAlbumsPage>>({ queryKey: queryKeys.search.all }, results => {
        if (!results) return results;
        const pages = results.pages.map(page => ({
          ...page,
          albums: page.albums.map(result => (result.spotifyID === album.spotifyID ? { ...result, bookmarked: next } : result)),
        }));
        return { ...results, pages };
      });
    },
    onError: () => toast.error("The bookmark couldn't be saved. Try again."),
    // Returning the refetch keeps the mutation pending until the bookmarks list has the new state, so the button doesn't flick back
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.bookmarks.all }), queryClient.invalidateQueries({ queryKey: queryKeys.discover })]),
  });

  const shownBookmarked = toggle.isPending ? toggle.variables : bookmarked;

  // The button isn't disabled while it saves, because a disabled button loses the focus
  const press = () => {
    if (!toggle.isPending) toggle.mutate(!shownBookmarked);
  };

  return (
    <IconButton ref={buttonRef} className={styles.button} aria-label={`Bookmark ${album.name}`} aria-pressed={shownBookmarked} aria-disabled={toggle.isPending} onClick={press}>
      <BookmarkSimpleIcon weight={shownBookmarked ? "fill" : "bold"} aria-hidden="true" />
    </IconButton>
  );
}
