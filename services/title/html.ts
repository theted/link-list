// Titles from a page's HTML, and from its address

import { cleanTitle } from "./text";

// Tags longer than this, and titles past this many, aren't read
const MAX_TAG = 8192;
const MAX_TITLES = 50;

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

export const attributes = (tag: string) => {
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
