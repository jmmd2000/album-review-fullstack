import { Link } from "@tanstack/react-router";
import { countPages, pageNumbers, searchForPage } from "@/lib/pageNumbers";
import styles from "./Pagination.module.css";

interface PaginationProps {
  /** The current page, from the route's search params. */
  page: number;
  totalCount: number;
}

/** Links to the other pages of a list, keeping the rest of the URL's search params. */
export function Pagination({ page, totalCount }: PaginationProps) {
  const totalPages = countPages(totalCount);
  if (totalPages <= 1) return null;

  return (
    <nav className={styles.pages} aria-label="Pages">
      {page > 1 && (
        <Link to="." search={searchForPage(page - 1)} className={styles.step}>
          Previous page
        </Link>
      )}
      <span className={styles.numbers}>
        {pageNumbers(page, totalPages).map((entry, index) =>
          entry === "gap" ? (
            <span key={`gap-${index}`} aria-hidden="true">
              …
            </span>
          ) : (
            // The link to page one has no page param, and explicitUndefined stops it counting as the current page on every page
            <Link key={entry} to="." search={searchForPage(entry)} activeOptions={{ explicitUndefined: true }} className={styles.number} aria-label={`Page ${entry}`}>
              {entry}
            </Link>
          )
        )}
      </span>
      {page < totalPages && (
        <Link to="." search={searchForPage(page + 1)} className={styles.step}>
          Next page
        </Link>
      )}
    </nav>
  );
}
