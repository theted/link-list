// Finds the icon of a saved link's site, and the picture its page is shared
// with. Best effort, like titles: null when there's nothing to show. All of it
// goes through the fetcher that keeps to public addresses.

import { youTubeVideo } from "../../shared/url";
import { PAGE_HEADERS } from "../title/page";
import { type FetchHooks, fetchPublic, USER_AGENT } from "../title/request";
import { coversIn, iconsIn } from "./find";
import { type Picture, tidyCover, tidyIcon } from "./shrink";

export type { Picture };

// Everything one picture takes, redirects included, must be over by then
const TOTAL_TIMEOUT_MS = 8000;
const MAX_HEAD_BYTES = 1_000_000;
const MAX_ICON_BYTES = 500_000;
const MAX_COVER_BYTES = 5_000_000;
// How many of a page's pictures are tried
const MAX_TRIES = 3;

const PICTURE_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "image/webp,image/png,image/jpeg,image/svg+xml;q=0.9,image/*;q=0.8",
};

type Job = { signal: AbortSignal; until: number; hooks: FetchHooks };

const newJob = (hooks: FetchHooks): Job => ({
  signal: AbortSignal.timeout(TOTAL_TIMEOUT_MS),
  until: performance.now() + TOTAL_TIMEOUT_MS,
  hooks,
});

// The whole body, or null when it's larger than that or comes too slowly
const readAll = async (body: AsyncIterable<Uint8Array>, max: number, until: number) => {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > max || performance.now() > until) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

// A page up to its <body>: what's looked for is in <head>
const readHead = async (body: AsyncIterable<Uint8Array>, until: number) => {
  const decoder = new TextDecoder();
  let html = "";
  for await (const chunk of body) {
    if (performance.now() > until) return html;
    const from = Math.max(0, html.length - 8);
    html += decoder.decode(chunk, { stream: true });
    if (/<\/head|<body/i.test(html.slice(from)) || html.length > MAX_HEAD_BYTES) break;
  }
  return html;
};

// A picture written out in the page itself
const readDataUrl = (url: URL) => {
  const [, base64, data] = /^data:[^,]*?(;base64)?,(.*)$/is.exec(url.href) ?? [];
  if (data === undefined) return null;
  try {
    const text = decodeURIComponent(data);
    return Buffer.from(text, base64 ? "base64" : "utf8");
  } catch {
    return null;
  }
};

const open = async (url: URL, headers: Record<string, string>, { signal, hooks }: Job) => {
  const res = await fetchPublic(url, signal, headers, hooks);
  if (res && res.status >= 200 && res.status < 300) return res;
  res?.body.destroy();
  return null;
};

type Tidy = (bytes: Uint8Array) => Promise<Picture | null>;

// The first of these addresses that has a usable picture
const firstOf = async (urls: URL[], max: number, tidy: Tidy, job: Job) => {
  for (const url of urls) {
    try {
      let bytes: Buffer | null = null;
      if (url.protocol === "data:") {
        bytes = readDataUrl(url);
      } else {
        const res = await open(url, PICTURE_HEADERS, job);
        if (!res) continue;
        try {
          bytes = await readAll(res.body, max, job.until);
        } finally {
          res.body.destroy();
        }
      }
      const picture = bytes && (await tidy(bytes));
      if (picture) return picture;
    } catch {
      // Unreachable, or not what it said it was: the next one may do
    }
  }
  return null;
};

const readPage = async (url: URL, job: Job) => {
  try {
    const res = await open(url, PAGE_HEADERS, job);
    if (!res) return null;
    try {
      const type = String(res.headers["content-type"] ?? "");
      if (!/html/i.test(type)) return null;
      return { url: res.url, html: await readHead(res.body, job.until) };
    } finally {
      res.body.destroy();
    }
  } catch {
    return null;
  }
};

const sameSite = (a: URL, b: URL) =>
  a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");

// Named by the site's home page, or at the address every browser tries. A
// home page that sends visitors elsewhere, to sign in for one, names that
// other place's icon, so then the site's own address goes first.
export const findIcon = async (link: string, hooks: FetchHooks = {}) => {
  const url = new URL(link);
  const job = newJob(hooks);
  const home = await readPage(new URL("/", url), job);
  const named = home ? iconsIn(home.html, home.url).slice(0, MAX_TRIES) : [];
  const usual = new URL("/favicon.ico", url);
  const candidates = home && sameSite(home.url, url) ? [...named, usual] : [usual, ...named];
  const icon = await firstOf(candidates, MAX_ICON_BYTES, tidyIcon, job);
  if (icon || url.pathname === "/") return icon;

  // Several people's sites can share an address, each in a folder of its own
  const page = await readPage(url, job);
  return page && firstOf(iconsIn(page.html, page.url).slice(0, MAX_TRIES), MAX_ICON_BYTES, tidyIcon, job);
};

export const findCover = async (link: string, hooks: FetchHooks = {}) => {
  const url = new URL(link);
  const job = newJob(hooks);
  const tryAll = (urls: URL[]) => firstOf(urls.slice(0, MAX_TRIES), MAX_COVER_BYTES, tidyCover, job);

  // YouTube's pages are huge, and its pictures have a fixed address
  const video = youTubeVideo(url);
  if (video && /^[\w-]{6,20}$/.test(video)) {
    return tryAll([new URL(`https://i.ytimg.com/vi/${video}/hqdefault.jpg`)]);
  }

  const page = await readPage(url, job);
  // Without a page there may still be a picture: the link itself is one
  return tryAll(page ? coversIn(page.html, page.url) : [url]);
};
