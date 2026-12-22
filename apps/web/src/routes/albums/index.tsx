import { Fragment } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate, redirect, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { queryKeys } from "@/lib/queryKeys";
import { socialMeta } from "@/lib/socialMeta";
import { client, handle } from "@/lib/client";
import { groupBySeparator, letterSeparator, scoreSeparator, yearSeparator } from "@/lib/separators";
import { useListControls } from "@/hooks/useListControls";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { describeResults } from "@/lib/describeResults";
import { useAuth } from "@/auth/useAuth";
import { describeSortedAmount } from "@/lib/listening";
import { isListeningSort, isRefusedListeningSort, LISTENING_SORTS, withoutSort } from "@/lib/listeningSort";
import { AlbumCard } from "@/components/album/AlbumCard";
import { CardGrid } from "@/components/ui/CardGrid";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageState } from "@/components/ui/PageState";
import { Pagination } from "@/components/ui/Pagination";
import { PastLastPage } from "@/components/ui/PastLastPage";
import { SortSelect } from "@/components/ui/SortSelect";
import { GenreSelect } from "@/components/ui/GenreSelect";
import { SearchForm } from "@/components/ui/SearchForm";
import { RouteError } from "@/components/ui/RouteError";
import { SeparatorTile } from "@/components/ui/SeparatorTile";

import type { DisplayAlbum, GetPaginatedAlbumsOptions } from "@shared/types";
import type { Separator } from "@/lib/separators";
import type { SortOption } from "@/components/ui/SortSelect";

// Values left at these stay out of the URL
const defaultSearch = { page: 1, search: "", orderBy: "createdAt", order: "desc", genres: "", groups: "on" } as const;

/** The URL's search params. A missing or invalid value falls back to its default rather than reaching the API */
const albumsSearchSchema = z.object({
  page: z.coerce.number().int().positive().default(defaultSearch.page).catch(defaultSearch.page),
  search: z.coerce.string().default(defaultSearch.search).catch(defaultSearch.search),
  orderBy: z.enum(["createdAt", "finalScore", "releaseYear", "name", "plays", "minutes"]).default(defaultSearch.orderBy).catch(defaultSearch.orderBy),
  order: z.enum(["asc", "desc"]).default(defaultSearch.order).catch(defaultSearch.order),
  // Genre slugs joined with commas. Older links wrote them as an array, so that's read too
  genres: z
    .preprocess(value => (Array.isArray(value) ? value.join(",") : value), z.string())
    .default(defaultSearch.genres)
    .catch(defaultSearch.genres),
  // "off" hides the separator tiles. It only changes the page, so it isn't sent to the API
  groups: z.enum(["on", "off"]).default(defaultSearch.groups).catch(defaultSearch.groups),
});

const sortOptions: SortOption<z.infer<typeof albumsSearchSchema>["orderBy"]>[] = [
  { label: "Newest", reversedLabel: "Oldest", value: "createdAt", direction: "desc" },
  { label: "Score", reversedLabel: "Lowest score", value: "finalScore", direction: "desc" },
  { label: "Released", reversedLabel: "Earliest", value: "releaseYear", direction: "desc" },
  { label: "Name", reversedLabel: "Name, Z to A", value: "name", direction: "asc" },
];

async function fetchPaginatedAlbums(options: GetPaginatedAlbumsOptions) {
  return handle(
    client.api.albums.$get({
      query: {
        ...(options.page ? { page: String(options.page) } : {}),
        ...(options.order ? { order: options.order } : {}),
        ...(options.orderBy ? { orderBy: options.orderBy } : {}),
        ...(options.search ? { search: options.search } : {}),
        ...(options.genres && options.genres.length > 0 ? { genres: options.genres.join(",") } : {}),
        ...(options.secondaryOrderBy ? { secondaryOrderBy: options.secondaryOrderBy } : {}),
        ...(options.secondaryOrder ? { secondaryOrder: options.secondaryOrder } : {}),
      },
    })
  );
}

const albumQueryOptions = (options: GetPaginatedAlbumsOptions) =>
  queryOptions({
    queryKey: queryKeys.albums.list(options),
    queryFn: () => fetchPaginatedAlbums(options),
    staleTime: 1000 * 60 * 10,
  });

export const Route = createFileRoute("/albums/")({
  // The plays and minutes sorts are for the admin, and the server render can't send the login cookie, so those sorts render in the browser
  ssr: ({ search }) => !(search.status === "success" && isListeningSort(search.value.orderBy)),
  validateSearch: albumsSearchSchema,
  search: { middlewares: [stripSearchParams(defaultSearch)] },
  loaderDeps: ({ search }) => ({
    page: search.page,
    search: search.search,
    orderBy: search.orderBy,
    order: search.order,
    genres: search.genres === "" ? [] : search.genres.split(","),
  }),
  loader: {
    // Waits for the list before the page shows. Without it, going back after the list has left the cache opens an empty page at the top.
    staleReloadMode: "blocking",
    handler: async ({ deps, context }) => {
      try {
        await context.queryClient.ensureQueryData(albumQueryOptions(deps));
      } catch (error) {
        if (isRefusedListeningSort(deps.orderBy, error)) throw redirect({ to: "/albums", search: withoutSort, replace: true });
        throw error;
      }
    },
  },
  component: RouteComponent,
  errorComponent: ({ error, reset }) => <RouteError error={error} reset={reset} />,
  head: () => ({
    meta: socialMeta({
      title: "Albums",
      description: "Every album I have reviewed, scored out of 100.",
    }),
  }),
});

// Newest first isn't grouped, since months would break it up every few covers
function isGroupedSort(orderBy: GetPaginatedAlbumsOptions["orderBy"]): boolean {
  return orderBy === "finalScore" || orderBy === "releaseYear" || orderBy === "name";
}

function albumSeparator(album: DisplayAlbum, orderBy: GetPaginatedAlbumsOptions["orderBy"]): Separator | null {
  switch (orderBy) {
    case "finalScore":
      return scoreSeparator(album.finalScore);
    case "releaseYear":
      return yearSeparator(album.releaseYear);
    case "name":
      return letterSeparator(album.name);
    default:
      return null;
  }
}

function RouteComponent() {
  const { orderBy } = Route.useSearch();
  const { isAdmin, isPending } = useAuth();

  if (isListeningSort(orderBy) && !isPending && !isAdmin) return <Navigate to="/albums" search={withoutSort} replace />;
  return <AlbumsList />;
}

function AlbumsList() {
  const options = Route.useSearch();
  const deps = Route.useLoaderDeps();
  const { data } = useSuspenseQuery(albumQueryOptions(deps));
  const navigate = useNavigate({ from: Route.fullPath });
  const { isAdmin } = useAuth();

  const { search } = useListControls({ navigate });

  const genreNames = deps.genres.map(slug => data.genres.find(genre => genre.slug === slug)?.name ?? slug);
  useAnnouncement(describeResults({ count: data.totalCount, noun: "album", search: options.search, genres: genreNames }));

  const { orderBy, order } = options;
  // A list sorted by plays or minutes only loads for the admin, so it can offer them before the login status arrives
  const showListeningSorts = isAdmin || isListeningSort(orderBy);
  const showTiles = isGroupedSort(orderBy) && options.groups === "on";

  return (
    <>
      <PageHeader title="Albums" count={data.totalCount} stackControls>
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
        <GenreSelect
          genres={data.genres}
          selected={deps.genres}
          onChange={slugs => {
            void navigate({
              search: prev => ({
                ...prev,
                genres: slugs.join(","),
                page: undefined,
              }),
            });
          }}
        />
        <SearchForm label="Search albums" defaultValue={options.search} onSearch={search} />
      </PageHeader>
      {data.albums.length === 0 && data.totalCount > 0 ? (
        <PastLastPage page={options.page} totalCount={data.totalCount} />
      ) : data.albums.length === 0 ? (
        <PageState title="No albums found" detail="Try a different search, or clear your filters." />
      ) : (
        <>
          <CardGrid>
            {groupBySeparator(data.albums, album => (showTiles ? albumSeparator(album, orderBy) : null)).map((group, index) => (
              <Fragment key={index}>
                {group.separator && <SeparatorTile {...group.separator} />}
                {group.items.map(album => (
                  <AlbumCard key={album.spotifyID} album={album} subtitle={describeSortedAmount(album)} />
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
