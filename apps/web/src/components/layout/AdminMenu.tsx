import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LockKeyIcon, LockKeyOpenIcon } from "@phosphor-icons/react";
import { useAuth } from "@/auth/useAuth";
import { toast } from "@/lib/toast";
import { useDismiss } from "@/hooks/useDismiss";
import { LoginForm } from "@/components/admin/LoginForm";
import { IconButton } from "@/components/ui/IconButton";
import styles from "./AdminMenu.module.css";

const ADMIN_LINKS = [
  { to: "/search", label: "Review an album" },
  { to: "/bookmarks", label: "Bookmarks" },
  { to: "/settings", label: "Settings" },
] as const;

/** The lock button in the nav: a password field when signed out, the admin links when signed in. */
export function AdminMenu() {
  const { isAdmin, logout } = useAuth();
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
      <IconButton
        ref={buttonRef}
        className={styles.key}
        aria-label="Admin"
        aria-expanded={open}
        aria-controls="admin-menu"
        data-signed-in={isAdmin ? "true" : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {isAdmin ? <LockKeyOpenIcon weight="bold" aria-hidden="true" /> : <LockKeyIcon weight="bold" aria-hidden="true" />}
      </IconButton>

      {open && (
        <div id="admin-menu" className={styles.menu}>
          {isAdmin ? (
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
          ) : (
            <LoginForm autoFocus onLogin={() => buttonRef.current?.focus()} />
          )}
        </div>
      )}
    </div>
  );
}
