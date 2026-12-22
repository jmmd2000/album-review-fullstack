import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LockKeyOpenIcon } from "@phosphor-icons/react";
import { useAuth } from "@/auth/useAuth";
import { focusPageHeading } from "@/lib/pageFocus";
import { toast } from "@/lib/toast";
import { useDismiss } from "@/hooks/useDismiss";
import { IconButton } from "@/components/ui/IconButton";
import styles from "./AdminMenu.module.css";

const ADMIN_LINKS = [
  { to: "/search", label: "Review an album" },
  { to: "/bookmarks", label: "Bookmarks" },
  { to: "/settings", label: "Settings" },
] as const;

/** The lock button in the nav, which opens the admin links. Visitors get nothing. */
export function AdminMenu() {
  const { isAdmin } = useAuth();

  // When the login ends, the lock leaves the page. If it had the focus, the page's heading takes it.
  useEffect(() => {
    if (!isAdmin) return;
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) focusPageHeading();
      });
    };
  }, [isAdmin]);

  return <div className={styles.space}>{isAdmin && <LockMenu />}</div>;
}

function LockMenu() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    if (!open) return;
    setOpen(false);
    // Waits for the menu to go and for a click outside it to land. A control that was clicked, or a new page's heading, keeps the focus.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) buttonRef.current?.focus({ preventScroll: true });
    });
  };

  useDismiss(wrapperRef, close);

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <IconButton ref={buttonRef} aria-label="Admin" aria-expanded={open} aria-controls="admin-menu" onClick={() => (open ? close() : setOpen(true))}>
        <LockKeyOpenIcon weight="bold" aria-hidden="true" />
      </IconButton>

      {open && (
        <div id="admin-menu" className={styles.menu}>
          <nav aria-label="Admin">
            <ul className={styles.links}>
              {ADMIN_LINKS.map(link => (
                <li key={link.to}>
                  <Link to={link.to} className={styles.link} onClick={close}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className={styles.foot}>
              <button
                type="button"
                className={styles.logout}
                onClick={() => {
                  logout().catch(() => toast.error("You couldn't be logged out. Try again."));
                  close();
                }}
              >
                Log out
              </button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
