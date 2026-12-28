// The addresses of a page's icons and of its preview picture

import { attributes } from "../title/html";
import { decodeEntities } from "../title/text";

// More tags than this, or longer ones, aren't read. Small icons are often
// written out in the tag itself.
const MAX_TAGS = 500;
const MAX_TAG = 16_384;

const TAG = /<(link|meta|base)(?=[\s/])/gi;
// To the end of the tag, which isn't a ">" inside a value
const REST = /^(?:"[^"]*"|'[^']*'|[^"'>])*/;

type Tag = { name: string; attrs: Map<string, string> };

const tagsIn = (html: string): Tag[] => {
  const tags: Tag[] = [];
  TAG.lastIndex = 0;
  for (let m = TAG.exec(html); m && tags.length < MAX_TAGS; m = TAG.exec(html)) {
    const rest = REST.exec(html.slice(TAG.lastIndex, TAG.lastIndex + MAX_TAG))![0];
    TAG.lastIndex += rest.length;
    const attrs = attributes(rest);
    for (const [name, value] of attrs) attrs.set(name, decodeEntities(value).trim());
    tags.push({ name: m[1].toLowerCase(), attrs });
  }
  return tags;
};

const resolve = (address: string | undefined, base: URL) => {
  if (!address) return null;
  try {
    const url = new URL(address, base);
    return /^(https?|data):$/.test(url.protocol) ? url : null;
  } catch {
    return null;
  }
};

// What the page's own addresses are relative to
const baseOf = (tags: Tag[], page: URL) =>
  resolve(tags.find((t) => t.name === "base")?.attrs.get("href"), page) ?? page;

const distinct = (urls: (URL | null)[]) =>
  [...new Map(urls.flatMap((url) => (url ? [[url.href, url] as const] : []))).values()];

// Higher is better: large enough to be sharp, but not a poster; then drawings,
// which any size suits; then unknown sizes, phones' icons, and tiny ones
const rankOf = (attrs: Map<string, string>) => {
  const rel = (attrs.get("rel") ?? "").toLowerCase().split(/\s+/);
  const isPhones = rel.some((r) => r.startsWith("apple-touch-icon"));
  if (!isPhones && !rel.includes("icon")) return 0;

  // One made for a dark tab would vanish on the white tile
  if (/dark/i.test(attrs.get("media") ?? "")) return 1;
  if (isPhones) return 5;
  if (/svg/i.test(attrs.get("type") ?? "") || /\.svg([?#]|$)|^data:image\/svg/i.test(attrs.get("href") ?? "")) {
    return 8;
  }
  const size = Math.max(0, ...(attrs.get("sizes") ?? "").split(/\s+/).map((s) => parseInt(s, 10) || 0));
  if (size === 0) return 6;
  if (size < 32) return 4;
  return size < 48 || size > 256 ? 7 : 9;
};

export const iconsIn = (html: string, page: URL) => {
  const tags = tagsIn(html);
  const base = baseOf(tags, page);
  const ranked = tags
    .filter((t) => t.name === "link")
    .map(({ attrs }) => ({ rank: rankOf(attrs), href: attrs.get("href") }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => b.rank - a.rank);
  return distinct(ranked.map(({ href }) => resolve(href, base)));
};

const COVERS = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"];

export const coversIn = (html: string, page: URL) => {
  const tags = tagsIn(html);
  const base = baseOf(tags, page);
  const named = (wanted: string) =>
    tags.find(
      ({ name, attrs }) =>
        name === "meta" &&
        (attrs.get("property") ?? attrs.get("name"))?.toLowerCase() === wanted &&
        attrs.get("content")
    )?.attrs.get("content");
  return distinct(COVERS.map((name) => resolve(named(name), base)));
};
