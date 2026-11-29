// The site's own address, as printed on saved images and story cards and used in links people
// share. Always the real domain, whichever address the page was opened on; local development
// keeps its own address so links work there.

import { SITE_HOST } from "../../shared/site";

export { SITE_HOST };

const isLocal = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);

/** "yearinbooks.app", or the local address during development. */
export function siteHost(): string {
  if (typeof location === "undefined") return SITE_HOST;
  return isLocal(location.host) ? location.host : SITE_HOST;
}

/** "https://yearinbooks.app", or the local origin during development. */
export function siteOrigin(): string {
  if (typeof location === "undefined") return `https://${SITE_HOST}`;
  return isLocal(location.host) ? location.origin : `https://${SITE_HOST}`;
}
