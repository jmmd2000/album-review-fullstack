import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { client, handle } from "@/lib/client";
import { queryKeys } from "@/lib/queryKeys";
import { useListControls } from "@/hooks/useListControls";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { describeResults } from "@/lib/describeResults";
import { AdminOnly } from "@/components/admin/AdminOnly";
import { AlbumCard } from "@/components/album/AlbumCard";
import { BookmarkButton } from "@/components/album/BookmarkButton";
import { CardGrid } from "@/components/ui/CardGrid";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageState } from "@/components/ui/PageState";
import { Pagination } from "@/components/ui/Pagination";
import { PastLastPage } from "@/components/ui/PastLastPage";
import { SearchForm } from "@/components/ui/SearchForm";
import { SortSelect } from "@/components/ui/SortSelect";
import { RouteError } from "@/components/ui/RouteError";
import { ButtonLink } from "@/components/ui/ButtonLink";
import styles from "./index.module.css";

import type { GetPaginatedBookmarkedAlbumsOptions } from "@shared/types";
import type { SortOption } from "@/components/ui/SortSelect";

// Values left at these stay out of the URL
const defaultSearch = { page: 1, search: "", orderBy: "createdAt", order: "desc" } as const;

const bookmarksSearchSchema = z.object({
  page: z.coerce.number().int().positive().default(defaultSearch.page).catch(defaultSearch.page),
  search: z.coerce.string().default(defaultSearch.search).catch(defaultSearch.search),
  orderBy: z.enum(["createdAt", "artistName", "name", "releaseYear"]).default(defaultSearch.orderBy).catch(defaultSearch.orderBy),
  order: z.enum(["asc", "desc"]).default(defaultSearch.order).catch(defaultSearch.order),
});

const sortOptions: SortOption<z.infer<typeof bookmarksSearchSchema>["orderBy"]>[] = [
  { label: "Added", reversedLabel: "First added", value: "createdAt", direction: "desc" },
  { label: "Artist", reversedLabel: "Artist, Z to A", value: "artistName", direction: "asc" },
  { label: "Name", reversedLabel: "Name, Z to A", value: "name", direction: "asc" },
  { label: "Released", reversedLabel: "Earliest", value: "releaseYear", direction: "desc" },
];

const bookmarksQueryOptions = (options: GetPaginatedBookmarkedAlbumsOptions) =>
  queryOptions({
    queryKey: queryKeys.bookmarks.list(options),
    queryFn: () =>
      handle(
        client.api.bookmarks.$get({
          query: {
            ...(options.page ? { page: String(options.page) } : {}),
            ...(options.order ? { order: options.order } : {}),
            ...(options.orderBy ? { orderBy: options.orderBy } : {}),
            ...(options.search ? { search: options.search } : {}),
          },
        })
      ),
    staleTime: 1000 * 60 * 10,
  });

const draftsQueryOptions = queryOptions({
  queryKey: queryKeys.drafts.all,
  queryFn: () => handle(client.api.drafts.$get()),
});

export const Route = createFileRoute("/bookmarks/")({
  validateSearch: bookmarksSearchSchema,
  search: { middlewares: [stripSearchParams(defaultSearch)] },
  loaderDeps: ({ search }) => search,
  // Prefetch, because it doesn't throw. The list needs admin, and visitors should see the log in note, not an error
  loader: {
    // Waits for the list before the page shows. Without it, going back after the list has left the cache opens an empty page at the top.
    staleReloadMode: "blocking",
    handler: async ({ deps, context }) => {
      await Promise.all([context.queryClient.prefetchQuery(bookmarksQueryOptions(deps)), context.queryClient.prefetchQuery(draftsQueryOptions)]);
    },
  },
  component: RouteComponent,
  errorComponent: ({ error, reset }) => <RouteError error={error} reset={reset} />,
  head: () => ({
    meta: [{ title: "Bookmarks" }],
  }),
});

function RouteComponent() {
  return (
    <AdminOnly>
      <Bookmarks />
    </AdminOnly>
  );
}

function Bookmarks() {
  const options = Route.useSearch();
  const { data } = useSuspenseQuery(bookmarksQueryOptions(options));
  const { data: drafts } = useSuspenseQuery(draftsQueryOptions);
  const navigate = useNavigate({ from: Route.fullPath });
  const { search } = useListControls({ navigate });
  useAnnouncement(describeResults({ count: data.totalCount, noun: "bookmark", search: options.search }));

  return (
    <>
      <PageHeader title="Bookmarks" count={data.totalCount} stackControls>
        <SortSelect
          options={sortOptions}
          value={options.orderBy}
          direction={options.order}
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
        />
        <SearchForm label="Search bookmarks" defaultValue={options.search} onSearch={search} />
      </PageHeader>
      {drafts.albums.length > 0 && (
        <section className={styles.drafts}>
          <SectionHeader title="Drafts" aside="Newest first" />
          <CardGrid>
            {drafts.albums.map(album => (
              <AlbumCard key={album.spotifyID} album={album} />
            ))}
          </CardGrid>
        </section>
      )}
      {data.albums.length === 0 && data.totalCount > 0 ? (
        <PastLastPage page={options.page} totalCount={data.totalCount} />
      ) : data.albums.length === 0 ? (
        options.search ? (
          <PageState title="No bookmarks match that" detail="Try a different search." />
        ) : (
          <PageState title="Nothing bookmarked yet" detail="Bookmark albums from the search to review them later.">
            <ButtonLink to="/search" variant="secondary">
              Find an album
            </ButtonLink>
          </PageState>
        )
      ) : (
        <>
          <CardGrid>
            {data.albums.map(album => (
              <AlbumCard key={album.spotifyID} album={album} action={<BookmarkButton album={album} bookmarked />} />
            ))}
          </CardGrid>
          <Pagination page={options.page} totalCount={data.totalCount} />
        </>
      )}
    </>
  );
}
