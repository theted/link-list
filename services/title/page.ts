// Reading just enough of a page to know its title

import { titleFromHtml } from "./html";
import { fetchPublic, USER_AGENT } from "./request";

// YouTube channel pages put the <title> about 870 KB in
const MAX_PAGE_BYTES = 2_000_000;
const MAX_CHUNKS = 20_000;
// Where the charset is declared, if it is
const START = 4096;
// Longer than any of the tags looked for, which can straddle chunks
const OVERLAP = 64;

// Reads until the title (and og:title, or the end of <head>) is in, as some
// servers take seconds to send the rest of a large page
export const readHead = async (body: AsyncIterable<Uint8Array>, until: number) => {
  // Maps bytes one to one, so it finds tags whatever the charset is
  const probe = new TextDecoder("windows-1252");
  const chunks: Uint8Array[] = [];
  const seen = { title: false, og: false, body: false };
  let size = 0;
  let start = "";
  let tail = "";

  for await (const chunk of body) {
    if (performance.now() > until) return null;
    chunks.push(chunk);
    size += chunk.length;

    const piece = probe.decode(chunk, { stream: true });
    if (start.length < START) start += piece.slice(0, START - start.length);
    const text = tail + piece;
    seen.title ||= /<\/title>/i.test(text);
    seen.og ||= /og:title/i.test(text);
    seen.body ||= /<body[\s>]/i.test(text);
    tail = text.slice(-OVERLAP);

    if (seen.title && (seen.og || seen.body)) break;
    if (size >= MAX_PAGE_BYTES || chunks.length >= MAX_CHUNKS) break;
  }
  return { bytes: Buffer.concat(chunks), start };
};

// What a page is asked for with
export const PAGE_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
  "Accept-Encoding": "gzip, deflate, br",
};

const charsetOf = (contentType: string, head: string) =>
  /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
  /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
  "utf-8";

export const titleFromPage = async (url: URL, signal: AbortSignal, until: number) => {
  try {
    const res = await fetchPublic(url, signal, PAGE_HEADERS);
    if (!res) return null;

    // Error pages and bot challenges have titles too. An unread body would
    // hold its connection open, so it's let go.
    const type = String(res.headers["content-type"] ?? "");
    if (res.status < 200 || res.status > 299 || !/html/i.test(type)) {
      res.body.destroy();
      return null;
    }

    let head: Awaited<ReturnType<typeof readHead>>;
    try {
      head = await readHead(res.body, until);
    } finally {
      res.body.destroy();
    }
    if (!head) return null;

    let decoder: InstanceType<typeof TextDecoder>;
    try {
      decoder = new TextDecoder(charsetOf(type, head.start));
    } catch {
      decoder = new TextDecoder();
    }
    // Judged against the saved link, not where it redirected: an article
    // that now redirects to the home page shouldn't get the site's name
    return titleFromHtml(decoder.decode(head.bytes), url);
  } catch {
    return null;
  }
};
