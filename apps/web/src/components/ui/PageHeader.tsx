import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

interface PageHeaderProps {
  title: string;
  count?: number;
  children?: ReactNode;
  /** Gives the controls a row of their own under the title on a narrow page */
  stackControls?: boolean;
}

export function PageHeader({ title, count, children, stackControls = false }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>
        {title}
        {count !== undefined && <span className={styles.count}>{count.toLocaleString("en-GB")}</span>}
      </h1>
      {children && <div className={stackControls ? `${styles.controls} ${styles.stacked}` : styles.controls}>{children}</div>}
    </header>
  );
}
