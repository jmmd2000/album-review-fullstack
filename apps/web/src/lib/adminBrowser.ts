/** The localStorage key that says this browser was logged in on its last visit. */
const ADMIN_STORAGE_KEY = "admin";

/**
 * Runs in the document head before the page paints. It marks the page when this browser was logged in,
 * so the menu keeps a space for the lock and doesn't move when the login status arrives.
 */
export const adminScript = `
  try {
    if (localStorage.getItem("${ADMIN_STORAGE_KEY}")) document.documentElement.dataset.admin = "";
  } catch {}
`;

/** Shows or removes the space for the lock, and remembers it for the next visit. */
export function rememberAdmin(isAdmin: boolean): void {
  if (isAdmin) document.documentElement.dataset.admin = "";
  else delete document.documentElement.dataset.admin;

  try {
    if (isAdmin) localStorage.setItem(ADMIN_STORAGE_KEY, "1");
    else localStorage.removeItem(ADMIN_STORAGE_KEY);
  } catch {
    // Storage can be blocked, and then the menu moves once on the next visit
  }
}
