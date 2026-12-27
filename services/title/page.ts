// Reading just enough of a page to know its title

import { titleFromHtml } from "./html";
import { fetchPublic, USER_AGENT } from "./request";

// YouTube channel pages put the <title> about 870 KB in
const MAX_PAGE_BYTES = 2_000_000;

const charsetOf = (contentType: string, head: string) =>
  /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
  /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
  "utf-8";

export const titleFromPage = async (url: URL, signal: AbortSignal) => {
  try {
    const res = await fetchPublic(url, signal, {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      "Accept-Encoding": "gzip, deflate, br",
    });
    if (!res) return null;

    // Error pages and bot challenges have titles too. An unread body would
    // hold its connection open, so it's let go.
    const type = String(res.headers["content-type"] ?? "");
    if (res.status < 200 || res.status > 299 || !/html/i.test(type)) {
      res.body.destroy();
      return null;
    }

    // Read until the title (and og:title, or the end of <head>) is in, as
    // some servers take seconds to send the rest of a large page. The probe
    // maps bytes one to one, so it finds tags whatever the charset is.
    const probe = new TextDecoder("windows-1252");
    const chunks: Uint8Array[] = [];
    let text = "";
    let size = 0;
    const seen = { title: false, og: false, body: false };
    const check = (key: keyof typeof seen, re: RegExp, from: number) => {
      re.lastIndex = from;
      seen[key] ||= re.test(text);
    };

    try {
      for await (const value of res.body as AsyncIterable<Uint8Array>) {
        chunks.push(value);
        size += value.length;
        // Tags can straddle chunks, so look back a little
        const from = Math.max(0, text.length - 64);
        text += probe.decode(value, { stream: true });
        check("title", /<\/title>/gi, from);
        check("og", /og:title/gi, from);
        check("body", /<body[\s>]/gi, from);
        if ((seen.title && (seen.og || seen.body)) || size >= MAX_PAGE_BYTES) break;
      }
    } finally {
      res.body.destroy();
    }

    let decoder: InstanceType<typeof TextDecoder>;
    try {
      decoder = new TextDecoder(charsetOf(type, text.slice(0, 4096)));
    } catch {
      decoder = new TextDecoder();
    }
    // Judged against the saved link, not where it redirected: an article
    // that now redirects to the home page shouldn't get the site's name
    return titleFromHtml(decoder.decode(Buffer.concat(chunks)), url);
  } catch {
    return null;
  }
};
