import { useSyncExternalStore } from "react";
import { currentAnnouncement, subscribeToAnnouncements } from "@/lib/announcer";
import styles from "./Announcer.module.css";

/**
 * The hidden text that announce() fills for screen readers. It stays on every page,
 * because a screen reader only notices a change in a region that was already there.
 */
export function Announcer() {
  const message = useSyncExternalStore(subscribeToAnnouncements, currentAnnouncement, () => "");
  return (
    <p className={styles.announcer} role="status">
      {message}
    </p>
  );
}
