import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { XIcon } from "@phosphor-icons/react";
import { client, handleVoid } from "@/lib/client";
import { queryKeys } from "@/lib/queryKeys";
import { toast } from "@/lib/toast";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import { IconButton } from "@/components/ui/IconButton";
import styles from "./DismissButton.module.css";

import type { DisplayAlbum } from "@shared/types";

/** Dismisses a suggested album, so it leaves the page and is never suggested again. */
export function DismissButton({ album }: { album: DisplayAlbum }) {
  const queryClient = useQueryClient();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useFocusAfterRemoval(buttonRef);

  const dismiss = useMutation({
    mutationFn: () => handleVoid(client.api.discover.dismissed[":albumID"].$post({ param: { albumID: album.spotifyID } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.discover }),
    onError: () => toast.error("The album couldn't be dismissed. Try again."),
  });

  // The button isn't disabled while it saves, because a disabled button loses the focus
  const press = () => {
    if (!dismiss.isPending) dismiss.mutate();
  };

  return (
    <IconButton ref={buttonRef} className={styles.button} aria-label={`Dismiss ${album.name}`} aria-disabled={dismiss.isPending} onClick={press}>
      <XIcon weight="bold" aria-hidden="true" />
    </IconButton>
  );
}
