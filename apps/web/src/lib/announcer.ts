/** How long an announcement waits. A newer one in that time replaces it, so quick changes are read out once. */
const ANNOUNCEMENT_DELAY_MS = 150;

let message = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const subscribers = new Set<() => void>();

function showMessage(text: string) {
  message = text;
  subscribers.forEach(notify => notify());
}

/** Has a screen reader read the text out, through the Announcer. The message is emptied first, so the same text twice is read twice. */
export function announce(text: string) {
  clearTimeout(timer);
  showMessage("");
  if (text !== "") timer = setTimeout(() => showMessage(text), ANNOUNCEMENT_DELAY_MS);
}

export const currentAnnouncement = () => message;

export function subscribeToAnnouncements(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}
