import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { isListeningSort } from "@/lib/listeningSort";
import { queryKeys } from "@/lib/queryKeys";

/** True for a page of the albums or artists list sorted by plays or minutes, which carries those amounts. */
function isListSortedByListening([root, kind, options]: QueryKey): boolean {
  if (root !== queryKeys.albums.all[0] && root !== queryKeys.artists.all[0]) return false;
  return kind === "list" && isListeningSort((options as { orderBy?: string }).orderBy);
}

/** Removes everything about the admin's listening from the query cache. The settings queries hold recent plays and play counts. */
export function forgetListening(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: queryKeys.listening.all });
  queryClient.removeQueries({ queryKey: queryKeys.settings.all });
  queryClient.removeQueries({ predicate: query => isListSortedByListening(query.queryKey) });
}
