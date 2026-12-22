const HOME = "/";
/** Any origin works, because it only shows whether a path leads away from the site */
const OWN_ORIGIN = "https://site.invalid";

/**
 * The page to open after a login. It comes from the address, so anyone can write it.
 * Only a path on this site is used. Anything else, and the login page itself, gives the home page.
 */
export function safeReturnPath(value: string | undefined): string {
  if (!value?.startsWith("/")) return HOME;
  // Browsers drop tabs and line breaks from an address, so "/<tab>/host" would lead to another site
  if (/\p{Cc}/u.test(value)) return HOME;
  if (!URL.canParse(value, OWN_ORIGIN)) return HOME;

  const url = new URL(value, OWN_ORIGIN);
  if (url.origin !== OWN_ORIGIN) return HOME;
  // "/.//host" becomes "//host" once parsed
  if (url.pathname.startsWith("//")) return HOME;
  if (/^\/login\/*$/i.test(url.pathname)) return HOME;

  return url.pathname + url.search + url.hash;
}
