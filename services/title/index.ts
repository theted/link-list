// Finds a title for a saved link. Best effort throughout: null when nothing
// trustworthy turns up, and the app shows the URL instead.
//
// In order: the site's own API where it has one (YouTube's watch pages are
// 1.5 MB with the <title> 800 KB in, and Stack Overflow answers servers with
// a bot check), then the page's <title> or og:title, then words from the URL.

import { titleFromApi } from "./apis";
import { titleFromSlug } from "./html";
import { titleFromPage } from "./page";
import { tidyTitle } from "./text";

export { tidyTitle };

// Everything fetchTitle does, redirects included, must be over by then
const TOTAL_TIMEOUT_MS = 6000;

export const fetchTitle = async (link: string) => {
  const url = new URL(link);
  // One deadline for the whole lookup, so saving a link never waits on a
  // slow site; past it the link is saved without a (fetched) title
  const until = performance.now() + TOTAL_TIMEOUT_MS;
  const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
  const title =
    (await titleFromApi(url, signal)) ??
    (await titleFromPage(url, signal, until)) ??
    titleFromSlug(url);
  return title && tidyTitle(title);
};
