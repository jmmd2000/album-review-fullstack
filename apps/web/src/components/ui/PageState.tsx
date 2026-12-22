import type { ReactNode } from "react";
import styles from "./PageState.module.css";

interface PageStateProps {
  title: string;
  detail?: string;
  /** "status" when it takes the place of the page, "alert" for a failure. A list with no results is read out by its page. */
  role?: "status" | "alert";
  /** True when this is all the page shows, so the title is its heading */
  isWholePage?: boolean;
  /** Actions such as a retry button or a back link. */
  children?: ReactNode;
}

export function PageState({ title, detail, role, isWholePage = false, children }: PageStateProps) {
  const Title = isWholePage ? "h1" : "p";

  return (
    <div className={styles.state} role={role}>
      <Title className={styles.title}>{title}</Title>
      {detail && <p className={styles.detail}>{detail}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
