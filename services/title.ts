// Finds a title for a saved link. Best effort throughout: null when nothing
// trustworthy turns up, and the app shows the URL instead.
//
// In order: the site's own API where it has one (YouTube's watch pages are
// 1.5 MB with the <title> 800 KB in, and Stack Overflow answers servers with
// a bot check), then the page's <title> or og:title, then words from the URL.

import { lookup } from "node:dns/promises";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { pipeline, type Readable } from "node:stream";
import zlib from "node:zlib";

const USER_AGENT = "Mozilla/5.0 (compatible; link-list/1.0)";

// links.title is varchar(256)
const MAX_TITLE = 256;
// How much of a title is looked at, before entities and blanks are tidied away
const MAX_RAW_TITLE = 4096;
// Tags longer than this, and titles past this many, aren't read
const MAX_TAG = 8192;
const MAX_TITLES = 50;
// YouTube channel pages put the <title> about 870 KB in
const MAX_PAGE_BYTES = 2_000_000;
// Everything fetchTitle does, redirects included, must be over by then
const TOTAL_TIMEOUT_MS = 6000;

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

// Control characters (Postgres refuses NUL), halves of a surrogate pair, and
// the marks that reorder the text around them
const UNPRINTABLE = /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu;

// A title as it's stored: one line, printable, and at most MAX_TITLE long
export const tidyTitle = (text: string) => {
  const line = text
    .slice(0, MAX_RAW_TITLE)
    .replace(/\s+/g, " ")
    .replace(UNPRINTABLE, "")
    .trim();
  return [...line].slice(0, MAX_TITLE).join("").trim() || null;
};

// The same for text from a page, where characters can be written as entities
export const cleanTitle = (text: unknown) =>
  typeof text === "string"
    ? tidyTitle(decodeEntities(text.trimStart().slice(0, MAX_RAW_TITLE)))
    : null;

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

// Attribute values are optional
const ATTRIBUTE = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

const attributes = (tag: string) => {
  const attrs = new Map<string, string>();
  for (const m of tag.matchAll(ATTRIBUTE)) {
    const value = m[2] ?? m[3] ?? m[4];
    if (value !== undefined) attrs.set(m[1].toLowerCase(), value);
  }
  return attrs;
};

// Collects what a title can be made of
const scan = (html: string) => {
  const found = {
    titles: [] as { at: number; text: string | null }[],
    ogTitle: null as string | null,
    siteName: null as string | null,
    bodyAt: -1,
  };
  const tags = /<(title|meta|body)(?=[\s/>])/gi;
  const titleEnd = /<\/title/gi;
  let wantTitles = true;

  for (let m = tags.exec(html); m; m = tags.exec(html)) {
    const end = html.indexOf(">", tags.lastIndex);
    if (end < 0) break;
    const tag = end - m.index <= MAX_TAG ? html.slice(tags.lastIndex, end) : "";
    tags.lastIndex = end + 1;
    const kind = m[1].toLowerCase();

    if (kind === "body") {
      if (found.bodyAt < 0) found.bodyAt = m.index;
    } else if (kind === "meta") {
      const attrs = attributes(tag);
      const name = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
      const content = attrs.get("content");
      if (!name || !content) continue;
      if (name === "og:site_name") found.siteName ??= content;
      if (name === "og:title" || name === "twitter:title") found.ogTitle ??= content;
    } else if (wantTitles) {
      titleEnd.lastIndex = end;
      const close = titleEnd.exec(html)?.index;
      if (close !== undefined) {
        found.titles.push({ at: m.index, text: cleanTitle(html.slice(end + 1, close)) });
        tags.lastIndex = close;
      }
      // Without a closing tag here there's none further on either
      wantTitles = close !== undefined && found.titles.length < MAX_TITLES;
    }
  }
  return found;
};

// Picks the best title from a page's HTML
export const titleFromHtml = (html: string, url: URL) => {
  const { titles, bodyAt, ...meta } = scan(html);
  const siteName = cleanTitle(meta.siteName);
  const useful = (text: string | null) => isUseful(text, url, siteName);

  // Pages that rewrite their title can carry several in <head>, the real
  // one last (Medium's first is "Medium"). Some (YouTube channels) put it
  // after <body>, where the first one counts.
  const inHead = titles.filter((t) => bodyAt < 0 || t.at < bodyAt);
  const title =
    inHead.map((t) => t.text).filter(useful).at(-1) ??
    titles.map((t) => t.text).find(useful) ??
    null;

  const ogTitle = cleanTitle(meta.ogTitle);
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

// oEmbed answers { title }, the Stack Exchange API { items: [{ title }] }
type ApiAnswer = { title?: unknown; items?: { title?: unknown }[] };

const getJson = async (url: string, signal: AbortSignal): Promise<ApiAnswer | null> => {
  try {
    const res = await fetch(url, {
      signal,
      // These answer directly; a redirect would lead somewhere unvetted
      redirect: "error",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) return (await res.json()) as ApiAnswer;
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

const titleFromApi = async (url: URL, signal: AbortSignal) => {
  const api = apiUrlFor(url);
  if (!api) return null;
  const data = await getJson(api, signal);
  const title = cleanTitle(data?.title ?? data?.items?.[0]?.title);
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
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3], // multicast and reserved
];

const v4 = (ip: string) =>
  ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);

const isPrivateV4 = (ip: string) =>
  PRIVATE_V4.some(
    ([base, bits]) => v4(ip) >>> (32 - bits) === v4(base) >>> (32 - bits)
  );

// An IPv6 address as its 16 bytes, or null if it isn't one. Handles "::"
// and a dotted IPv4 tail, and drops a zone id ("fe80::1%eth0").
const v6Bytes = (ip: string): number[] | null => {
  let text = ip.split("%")[0].toLowerCase();
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (tail) {
    if (isIP(tail[1]) !== 4) return null;
    const n = v4(tail[1]);
    text =
      text.slice(0, -tail[1].length) +
      `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const groups = (part: string) => (part ? part.split(":") : []);
  const head = groups(halves[0]);
  const rest = halves.length === 2 ? groups(halves[1]) : [];
  const fill = 8 - head.length - rest.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const all = [...head, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...rest];
  const bytes: number[] = [];
  for (const g of all) {
    if (!/^[\da-f]{1,4}$/.test(g)) return null;
    const n = parseInt(g, 16);
    bytes.push(n >> 8, n & 0xff);
  }
  return bytes.length === 16 ? bytes : null;
};

// Anything that isn't a plain public address counts as private, including
// IPv6 forms that carry an IPv4 address (mapped, NAT64, 6to4, compatible)
export const isPrivateAddress = (ip: string): boolean => {
  const host = ip.replace(/^\[|\]$/g, "");
  if (isIP(host) === 4) return isPrivateV4(host);
  const b = isIP(host) === 6 ? v6Bytes(host) : null;
  if (!b) return true;

  const embedded = (at: number) => isPrivateV4(b.slice(at, at + 4).join("."));
  const zeros = (from: number, to: number) => b.slice(from, to).every((x) => x === 0);

  // ::/96: "::", "::1" and the deprecated IPv4-compatible form
  if (zeros(0, 12)) return true;
  // ::ffff:0:0/96, IPv4-mapped (dotted or hex, they're the same bytes)
  if (zeros(0, 10) && b[10] === 0xff && b[11] === 0xff) return embedded(12);
  // ::ffff:0:0:0/96, IPv4-translated (SIIT)
  if (zeros(0, 8) && b[8] === 0xff && b[9] === 0xff && zeros(10, 12)) return embedded(12);
  // 64:ff9b::/96, NAT64
  if (b[0] === 0 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b && zeros(4, 12)) {
    return embedded(12);
  }
  // Of the rest only 2000::/3 is handed out for public use, which leaves out
  // unique local, link-local, multicast and the discard and NAT64 ranges
  if (b[0] >> 5 !== 1) return true;
  // 2002::/16, 6to4
  if (b[0] === 0x20 && b[1] === 0x02) return embedded(2);
  // 2001::/23 (Teredo, ORCHID and other special uses), 2001:db8::/32 documentation
  if (b[0] === 0x20 && b[1] === 0x01) {
    return b[2] < 2 || (b[2] === 0x0d && b[3] === 0xb8);
  }
  // 3fff::/20, documentation
  return b[0] === 0x3f && b[1] === 0xff && b[2] < 0x10;
};

type Answer = { address: string; family: number };

// Every address a name resolves to, IPv4 first (the box may have no IPv6
// route), or null unless all of them are public. The wait for DNS counts
// against the caller's deadline.
const resolvePublic = async (
  hostname: string,
  signal: AbortSignal,
  find: (host: string) => Promise<Answer[]> = (host) => lookup(host, { all: true }),
  isPrivate = isPrivateAddress
): Promise<Answer[] | null> => {
  const host = hostname.replace(/^\[|\]$/g, "");
  try {
    const answers = isIP(host)
      ? [{ address: host, family: isIP(host) }]
      : await new Promise<Answer[]>((resolve, reject) => {
          signal.throwIfAborted();
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
          find(host).then(resolve, reject);
        });
    if (answers.length === 0 || answers.some((a) => isPrivate(a.address))) {
      return null;
    }
    return [...answers].sort((x, y) => x.family - y.family);
  } catch {
    return null;
  }
};

// Errors that mean "couldn't reach this address", where the next may work
const UNREACHABLE = ["ECONNREFUSED", "ENETUNREACH", "EHOSTUNREACH", "EADDRNOTAVAIL"];

const decoders = {
  gzip: zlib.createGunzip,
  deflate: zlib.createInflate,
  br: zlib.createBrotliDecompress,
};

type Page = { status: number; headers: IncomingMessage["headers"]; body: Readable };

const requestPinned = (
  url: URL,
  to: { address: string; family: number },
  signal: AbortSignal,
  headers: Record<string, string>
) =>
  new Promise<IncomingMessage>((resolve, reject) => {
    const secure = url.protocol === "https:";
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const req = (secure ? https : http).request(
      {
        host: to.address,
        family: to.family,
        port: Number(url.port) || (secure ? 443 : 80),
        path: url.pathname + url.search,
        method: "GET",
        headers: { ...headers, Host: url.host },
        // Certificate and SNI are for the name, not the pinned address
        servername: secure && !isIP(host) ? host : undefined,
        signal,
      },
      resolve
    );
    req.on("error", reject);
    req.end();
  });

// GET, but only over http(s) on ports 80 and 443, and with every hop of a
// redirect held to the same rules as the first. One signal covers the lot.
export const fetchPublic = async (
  start: URL,
  signal: AbortSignal,
  headers: Record<string, string>,
  // Overridable for tests only
  hooks: {
    find?: (host: string) => Promise<Answer[]>;
    isPrivate?: (ip: string) => boolean;
    ports?: string[];
  } = {}
): Promise<Page | null> => {
  const ports = hooks.ports ?? ["", "80", "443"];
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    if (
      !/^https?:$/.test(url.protocol) ||
      !ports.includes(url.port) ||
      url.username ||
      url.password
    ) {
      return null;
    }
    const answers = await resolvePublic(url.hostname, signal, hooks.find, hooks.isPrivate);
    if (!answers) return null;

    let res: IncomingMessage | undefined;
    for (const [i, to] of answers.entries()) {
      try {
        res = await requestPinned(url, to, signal, headers);
        break;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code ?? "";
        if (i === answers.length - 1 || !UNREACHABLE.includes(code)) throw err;
      }
    }
    if (!res) return null;
    const status = res.statusCode ?? 0;
    const location = status >= 300 && status < 400 && res.headers.location;
    if (location) {
      res.destroy();
      url = new URL(location, url);
      continue;
    }

    const encoding = String(res.headers["content-encoding"] ?? "").trim().toLowerCase();
    const decode = decoders[encoding as keyof typeof decoders];
    const body: Readable = decode ? pipeline(res, decode(), () => {}) : res;
    return { status, headers: res.headers, body };
  }
  return null;
};

const charsetOf = (contentType: string, head: string) =>
  /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
  /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
  "utf-8";

const titleFromPage = async (url: URL, signal: AbortSignal) => {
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

export const fetchTitle = async (link: string) => {
  const url = new URL(link);
  // One deadline for the whole lookup, so saving a link never waits on a
  // slow site; past it the link is saved without a (fetched) title
  const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
  const title =
    (await titleFromApi(url, signal)) ??
    (await titleFromPage(url, signal)) ??
    titleFromSlug(url);
  return title && tidyTitle(title);
};
