import { Fragment } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate, redirect, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { queryKeys } from "@/lib/queryKeys";
import { socialMeta } from "@/lib/socialMeta";
import { client, handle } from "@/lib/client";
import { groupBySeparator, letterSeparator, scoreSeparator } from "@/lib/separators";
import { useListControls } from "@/hooks/useListControls";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { describeResults } from "@/lib/describeResults";
import { useAuth } from "@/auth/useAuth";
import { describeSortedAmount } from "@/lib/listening";
import { isListeningSort, isRefusedListeningSort, LISTENING_SORTS, withoutSort } from "@/lib/listeningSort";
import { ArtistCard } from "@/components/artist/ArtistCard";
import { CardGrid } from "@/components/ui/CardGrid";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageState } from "@/components/ui/PageState";
import { Pagination } from "@/components/ui/Pagination";
import { PastLastPage } from "@/components/ui/PastLastPage";
import { SortSelect } from "@/components/ui/SortSelect";
import { SearchForm } from "@/components/ui/SearchForm";
import { RouteError } from "@/components/ui/RouteError";
import { SeparatorTile } from "@/components/ui/SeparatorTile";

import type { DisplayArtist, GetPaginatedArtistsOptions } from "@shared/types";
import type { SortOption } from "@/components/ui/SortSelect";
import type { Separator } from "@/lib/separators";
import { PAGE_SIZE } from "@shared/constants";

// Values left at these stay out of the URL
const defaultSearch = { page: 1, search: "", orderBy: "totalScore", order: "desc", groups: "on" } as const;

/** The URL's search params. */
const artistsSearchSchema = z.object({
  page: z.coerce.number().int().positive().default(defaultSearch.page).catch(defaultSearch.page),
  search: z.coerce.string().default(defaultSearch.search).catch(defaultSearch.search),
  orderBy: z.enum(["totalScore", "peakScore", "latestScore", "reviewCount", "name", "plays", "minutes"]).default(defaultSearch.orderBy).catch(defaultSearch.orderBy),
  order: z.enum(["asc", "desc"]).default(defaultSearch.order).catch(defaultSearch.order),
  // "off" hides the separator tiles. It only changes the page, so it isn't sent to the API
  groups: z.enum(["on", "off"]).default(defaultSearch.groups).catch(defaultSearch.groups),
});

const sortOptions: SortOption<z.infer<typeof artistsSearchSchema>["orderBy"]>[] = [
  { label: "Score", reversedLabel: "Lowest score", value: "totalScore", direction: "desc" },
  { label: "Peak", reversedLabel: "Lowest peak", value: "peakScore", direction: "desc" },
  { label: "Latest", reversedLabel: "Lowest latest", value: "latestScore", direction: "desc" },
  { label: "Most reviewed", reversedLabel: "Fewest reviews", value: "reviewCount", direction: "desc" },
  { label: "Name", reversedLabel: "Name, Z to A", value: "name", direction: "asc" },
];

async function fetchPaginatedArtists(options: GetPaginatedArtistsOptions) {
  return handle(
    client.api.artists.$get({
      query: {
        ...(options.page ? { page: String(options.page) } : {}),
        ...(options.order ? { order: options.order } : {}),
        ...(options.orderBy ? { orderBy: options.orderBy } : {}),
        ...(options.search ? { search: options.search } : {}),
      },
    })
  );
}

const artistQueryOptions = (options: GetPaginatedArtistsOptions) =>
  queryOptions({
    queryKey: queryKeys.artists.list(options),
    queryFn: () => fetchPaginatedArtists(options),
    staleTime: 1000 * 60 * 10,
  });

export const Route = createFileRoute("/artists/")({
  // The plays and minutes sorts are for the admin, and the server render can't send the login cookie, so those sorts render in the browser
  ssr: ({ search }) => !(search.status === "success" && isListeningSort(search.value.orderBy)),
  validateSearch: artistsSearchSchema,
  search: { middlewares: [stripSearchParams(defaultSearch)] },
  loaderDeps: ({ search }) => ({
    page: search.page,
    search: search.search,
    orderBy: search.orderBy,
    order: search.order,
  }),
  loader: {
    // Waits for the list before the page shows. Without it, going back after the list has left the cache opens an empty page at the top.
    staleReloadMode: "blocking",
    handler: async ({ deps: { page, search, orderBy, order }, context }) => {
      try {
        await context.queryClient.ensureQueryData(artistQueryOptions({ page, search, orderBy, order }));
      } catch (error) {
        if (isRefusedListeningSort(orderBy, error)) throw redirect({ to: "/artists", search: withoutSort, replace: true });
        throw error;
      }
    },
  },
  component: RouteComponent,
  errorComponent: ({ error, reset }) => <RouteError error={error} reset={reset} />,
  head: () => ({
    meta: socialMeta({
      title: "Artists",
      description: "The artist leaderboard, every reviewed artist ranked by score.",
    }),
  }),
});

// The score chip follows whichever score dimension the list is ranked by, so a
// peak or latest sort shows those figures rather than the overall score.
function artistScore(artist: DisplayArtist, orderBy: GetPaginatedArtistsOptions["orderBy"]): number {
  switch (orderBy) {
    case "peakScore":
      return artist.peakScore;
    case "latestScore":
      return artist.latestScore;
    default:
      return artist.totalScore;
  }
}

// The card position is the row's place in the current ranking. Name and date
// sorts are not rankings, so no position is shown for them.
function isRankingSort(orderBy: GetPaginatedArtistsOptions["orderBy"]): boolean {
  return orderBy === "totalScore" || orderBy === "peakScore" || orderBy === "latestScore" || orderBy === "reviewCount";
}

// Score sorts group by the tier of the score shown on the card. Most reviewed isn't grouped.
function isGroupedSort(orderBy: GetPaginatedArtistsOptions["orderBy"]): boolean {
  return orderBy === "totalScore" || orderBy === "peakScore" || orderBy === "latestScore" || orderBy === "name";
}

function artistSeparator(artist: DisplayArtist, orderBy: GetPaginatedArtistsOptions["orderBy"]): Separator | null {
  switch (orderBy) {
    case "totalScore":
    case "peakScore":
    case "latestScore":
      return scoreSeparator(artist.unrated ? null : artistScore(artist, orderBy));
    case "name":
      return letterSeparator(artist.name);
    default:
      return null;
  }
}

function RouteComponent() {
  const { orderBy } = Route.useSearch();
  const { isAdmin, isPending } = useAuth();

  if (isListeningSort(orderBy) && !isPending && !isAdmin) return <Navigate to="/artists" search={withoutSort} replace />;
  return <ArtistsList />;
}

function ArtistsList() {
  const options = Route.useSearch();
  const { data } = useSuspenseQuery(artistQueryOptions(Route.useLoaderDeps()));
  const navigate = useNavigate({ from: Route.fullPath });
  const { isAdmin } = useAuth();

  const { search } = useListControls({ navigate });
  useAnnouncement(describeResults({ count: data.totalCount, noun: "artist", search: options.search }));

  const { orderBy, order } = options;
  const firstPosition = (options.page - 1) * PAGE_SIZE;
  const showPosition = isRankingSort(orderBy);
  // A list sorted by plays or minutes only loads for the admin, so it can offer them before the login status arrives
  const showListeningSorts = isAdmin || isListeningSort(orderBy);
  const showTiles = isGroupedSort(orderBy) && options.groups === "on";

  return (
    <>
      <PageHeader title="Artists" count={data.totalCount} stackControls>
        <SortSelect
          options={showListeningSorts ? [...sortOptions, ...LISTENING_SORTS] : sortOptions}
          value={orderBy}
          direction={order}
          onSortChange={(value, direction) => {
            void navigate({
              search: prev => ({
                ...prev,
                orderBy: value,
                order: direction,
                page: undefined,
              }),
            });
          }}
          groups={isGroupedSort(orderBy) ? showTiles : undefined}
          onGroupsChange={shown => void navigate({ search: prev => ({ ...prev, groups: shown ? "on" : "off" }) })}
        />
        <SearchForm label="Search artists" defaultValue={options.search} onSearch={search} />
      </PageHeader>
      {data.artists.length === 0 && data.totalCount > 0 ? (
        <PastLastPage page={options.page} totalCount={data.totalCount} />
      ) : data.artists.length === 0 ? (
        <PageState title="No artists found" detail="Try a different search." />
      ) : (
        <>
          <CardGrid>
            {groupBySeparator(data.artists, artist => (showTiles ? artistSeparator(artist, orderBy) : null)).map((group, groupIndex) => (
              <Fragment key={groupIndex}>
                {group.separator && <SeparatorTile {...group.separator} />}
                {group.items.map(artist => (
                  <ArtistCard
                    key={artist.spotifyID}
                    artist={artist}
                    position={artist.unrated || !showPosition ? null : firstPosition + data.artists.indexOf(artist) + 1}
                    score={artistScore(artist, orderBy)}
                    subtitle={describeSortedAmount(artist)}
                  />
                ))}
              </Fragment>
            ))}
          </CardGrid>
          <Pagination page={options.page} totalCount={data.totalCount} />
        </>
      )}
    </>
  );
}
