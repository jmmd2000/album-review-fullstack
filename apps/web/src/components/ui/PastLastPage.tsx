import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageState } from "@/components/ui/PageState";
import { countPages, searchForPage } from "@/lib/pageNumbers";

interface PastLastPageProps {
  /** The current page, from the route's search params. */
  page: number;
  totalCount: number;
}

/** Shows in place of a list when the page number is higher than the last page. Its button keeps the rest of the URL's search params. */
export function PastLastPage({ page, totalCount }: PastLastPageProps) {
  return (
    <PageState title={`There's no page ${page}`}>
      <ButtonLink to="." search={searchForPage(countPages(totalCount))} variant="secondary">
        Last page
      </ButtonLink>
    </PageState>
  );
}
