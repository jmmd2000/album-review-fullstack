import { ApiError } from "@/lib/client";
import type { RankBy } from "@/lib/listening";
import type { SortOption } from "@/components/ui/SortSelect";

/** The list sorts that only the admin can use. */
export const LISTENING_SORTS: SortOption<RankBy>[] = [
  { label: "Plays", reversedLabel: "Fewest plays", value: "plays", direction: "desc" },
  { label: "Minutes", reversedLabel: "Fewest minutes", value: "minutes", direction: "desc" },
];

/** True for a list sort that only the admin can use. */
export function isListeningSort(orderBy: string | undefined): orderBy is RankBy {
  return orderBy === "plays" || orderBy === "minutes";
}

/** True when the API refused a list because only the admin can sort by plays or minutes. */
export function isRefusedListeningSort(orderBy: string, error: unknown): boolean {
  return isListeningSort(orderBy) && error instanceof ApiError && error.status === 401;
}

/** A list's search params for the first page in its normal order. */
export function withoutSort<TSearch extends object>(search: TSearch) {
  return { ...search, orderBy: undefined, order: undefined, page: undefined };
}
