// Finds a title for a saved link. Best effort throughout: null when nothing
// trustworthy turns up, and the app shows the URL instead.
//
// In order: the site's own API where it has one (YouTube's watch pages are
// 1.5 MB with the <title> 800 KB in, and Stack Overflow answers servers with
// a bot check), then the page's <title> or og:title, then words from the URL.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const USER_AGENT = "Mozilla/5.0 (compatible; link-list/1.0)";

// links.title is varchar(256)
const MAX_TITLE = 256;
// YouTube channel pages put the <title> about 870 KB in
const MAX_PAGE_BYTES = 2_000_000;

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  laquo: "«",
  raquo: "»",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

export const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const point =
        code[1].toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      try {
        return String.fromCodePoint(point);
      } catch {
        return match;
      }
    }
    return entities[code.toLowerCase()] ?? match;
  });

const clean = (text: string | null | undefined) =>
  text ? decodeEntities(text).replace(/\s+/g, " ").trim() || null : null;

// Bot checks, consent screens and error pages often answer 200, so their
// titles are caught by name
const BLOCKED = [
  /^just a moment\b/i, // Cloudflare
  /^attention required\b/i, // Cloudflare
  /^access denied\b/i,
  /^before you continue\b/i, // Google's EU consent page
  /^are you a robot\b/i,
  /prove your humanity/i, // Reddit
  /^(security|robot) check\b/i,
  /^one more step\b/i,
  /^verify(ing)? (that )?you('re| are)( a)? human/i,
  // Only when the phrase is the whole title or followed by a separator,
  // so "Error handling in Rust" is a title and "Error Page | eBay" isn't
  /^(error( page)?|(page )?not found|40[34]( not found| forbidden)?|forbidden|(sign|log) ?in|captcha)\s*([|:·•\-–—]|$)/i,
];

const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// "Instagram" for a post, or "nytimes.com" for an article: the site's name
// says nothing about the page. A home page's title is its name, rightly.
const isSiteName = (title: string, url: URL, siteName?: string | null) => {
  if (url.pathname === "/" && !url.search) return false;
  const name = squash(title);
  const host = url.hostname.replace(/^(www|m)\./, "");
  return (
    name === squash(host) ||
    host.split(".").some((label) => label.length > 2 && label === name) ||
    (!!siteName && name === squash(siteName))
  );
};

export const isUseful = (
  title: string | null | undefined,
  url: URL,
  siteName?: string | null
): title is string =>
  !!title && !BLOCKED.some((re) => re.test(title)) && !isSiteName(title, url, siteName);

const metaContent = (html: string, names: string[]) => {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const m of tag.matchAll(
      /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
    )) {
      attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4]);
    }
    const name = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    if (name && names.includes(name) && attrs.get("content")) {
      return attrs.get("content")!;
    }
  }
  return null;
};

// Picks the best title from a page's HTML
export const titleFromHtml = (html: string, url: URL) => {
  const bodyAt = html.search(/<body[\s>]/i);
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(
    (m) => ({ at: m.index ?? 0, text: clean(m[1]) })
  );
  const siteName = clean(metaContent(html, ["og:site_name"]));
  const useful = (text: string | null) => isUseful(text, url, siteName);

  // Pages that rewrite their title can carry several in <head>, the real
  // one last (Medium's first is "Medium"). Some (YouTube channels) put it
  // after <body>, where the first one counts.
  const inHead = titles.filter((t) => bodyAt < 0 || t.at < bodyAt);
  const title =
    inHead.map((t) => t.text).filter(useful).at(-1) ??
    titles.map((t) => t.text).find(useful) ??
    null;

  const ogTitle = clean(metaContent(html, ["og:title", "twitter:title"]));
  const og = useful(ogTitle) ? ogTitle : null;

  if (!title || !og) return title ?? og;

  // og:title is usually the same title without the site's name around it
  // ("… - YouTube", "… · GitHub"); when the two disagree, <title> wins, as
  // it does over an og:title that is only the site's name
  const at = title.toLowerCase().indexOf(og.toLowerCase());
  if (at < 0) return title;
  const rest = (title.slice(0, at) + title.slice(at + og.length)).replace(
    /^[\s|:·•\-–—]+|[\s|:·•\-–—]+$/g,
    ""
  );
  return rest.length < og.length ? og : title;
};

// "why-is-processing-a-sorted-array-faster" reads better than the URL it's
// in, for pages that turn servers away
export const titleFromSlug = (url: URL) => {
  const segments = url.pathname.split("/").filter(Boolean);

  for (const segment of segments.slice(-2).reverse()) {
    let text: string;
    try {
      text = decodeURIComponent(segment);
    } catch {
      text = segment;
    }

    text = text
      .replace(/\.(s?html?|php|aspx?|jsp)$/i, "")
      // Trailing ids, as in Medium's "-7ca2f9a7c7d0"
      .replace(/[-_](?=[a-z]*\d)[a-z\d]{8,}$/i, "");

    const words = text.split(/[-_+\s]+/).filter(Boolean);
    const real = words.filter((w) => /^\p{L}{2,}$/u.test(w));

    if (words.length >= 3 && real.length >= words.length / 2) {
      const title = words.join(" ");
      return title[0].toUpperCase() + title.slice(1);
    }

    // Only look past the last segment when it's an id ("…/some-title/12345")
    if (/\p{L}{3,}/u.test(text)) break;
  }

  return null;
};

const getJson = async (url: string) => {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3000),
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) return await res.json();
    res.body?.cancel().catch(() => {});
    return null;
  } catch {
    return null;
  }
};

const STACK_EXCHANGE =
  /^(stackoverflow\.com|[a-z]{2}\.stackoverflow\.com|superuser\.com|serverfault\.com|askubuntu\.com|mathoverflow\.net|stackapps\.com|[a-z\d-]+\.stackexchange\.com)$/;

// The URL of a site API that has the title, for sites whose pages are too
// big or turn servers away
export const apiUrlFor = (url: URL) => {
  const host = url.hostname.replace(/^www\./, "");
  const encoded = encodeURIComponent(url.toString());

  if (
    host === "youtu.be" ||
    (/^((m|music)\.)?youtube\.com$/.test(host) &&
      /^\/(watch|shorts\/|live\/|playlist)/.test(url.pathname))
  ) {
    return `https://www.youtube.com/oembed?format=json&url=${encoded}`;
  }

  if (host === "vimeo.com" && /^\/\d+/.test(url.pathname)) {
    return `https://vimeo.com/api/oembed.json?url=${encoded}`;
  }

  const question = /^\/(?:questions|q)\/(\d+)/.exec(url.pathname);
  if (question && STACK_EXCHANGE.test(host)) {
    return `https://api.stackexchange.com/2.3/questions/${question[1]}?site=${host}`;
  }

  return null;
};

const titleFromApi = async (url: URL) => {
  const api = apiUrlFor(url);
  if (!api) return null;
  const data = await getJson(api);
  // oEmbed answers { title }, the Stack Exchange API { items: [{ title }] }
  const title = clean(data?.title ?? data?.items?.[0]?.title);
  return isUseful(title, url) ? title : null;
};

// The server fetches whatever people save, so it mustn't be pointed at
// itself, its neighbours on the box, or the cloud's metadata service
const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
];

const v4 = (ip: string) =>
  ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);

export const isPrivateAddress = (ip: string): boolean => {
  if (isIP(ip) === 4) {
    return PRIVATE_V4.some(
      ([base, bits]) => v4(ip) >>> (32 - bits) === v4(base) >>> (32 - bits)
    );
  }
  const v6 = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapped) return isPrivateAddress(mapped[1]);
  // Loopback, unspecified, unique local (fc00::/7), link-local (fe80::/10)
  return v6 === "::1" || v6 === "::" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6);
};

const isPublicHost = async (hostname: string) => {
  const host = hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host)
      ? [host]
      : (await lookup(host, { all: true })).map((a) => a.address);
    return addresses.length > 0 && !addresses.some(isPrivateAddress);
  } catch {
    return false;
  }
};

// fetch, but checking every hop of a redirect lands somewhere public
const fetchPublic = async (start: URL, init: RequestInit) => {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    if (!(await isPublicHost(url.hostname))) return null;
    const res = await fetch(url, { ...init, redirect: "manual" });
    const location = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!location) return res;
    res.body?.cancel().catch(() => {});
    url = new URL(location, url);
  }
  return null;
};

const charsetOf = (contentType: string, head: string) =>
  /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
  /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
  "utf-8";

const titleFromPage = async (url: URL) => {
  try {
    const res = await fetchPublic(url, {
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      },
    });
    if (!res) return null;

    // Error pages and bot challenges have titles too. An unread body would
    // hold its connection open, so it's let go.
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !res.body || !/html/i.test(type)) {
      res.body?.cancel().catch(() => {});
      return null;
    }

    // Read until the title (and og:title, or the end of <head>) is in, as
    // some servers take seconds to send the rest of a large page. The probe
    // maps bytes one to one, so it finds tags whatever the charset is.
    const reader = res.body.getReader();
    const probe = new TextDecoder("windows-1252");
    const chunks: Uint8Array[] = [];
    let text = "";
    let size = 0;
    const seen = { title: false, og: false, body: false };
    const check = (key: keyof typeof seen, re: RegExp, from: number) => {
      re.lastIndex = from;
      seen[key] ||= re.test(text);
    };

    while (size < MAX_PAGE_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
      // Tags can straddle chunks, so look back a little
      const from = Math.max(0, text.length - 64);
      text += probe.decode(value, { stream: true });
      check("title", /<\/title>/gi, from);
      check("og", /og:title/gi, from);
      check("body", /<body[\s>]/gi, from);
      if (seen.title && (seen.og || seen.body)) break;
    }
    reader.cancel().catch(() => {});

    let decoder: TextDecoder;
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

export const fetchTitle = async (link: string) => {
  const url = new URL(link);
  const title =
    (await titleFromApi(url)) ??
    (await titleFromPage(url)) ??
    titleFromSlug(url);
  return title?.slice(0, MAX_TITLE) ?? null;
};
