// URL handling shared by the server (routes/links.ts) and the app (src/),
// so a link the app calls a duplicate is the one the server would save

// Links can be long (maps, shops, search results); this keeps them sane
export const MAX_URL_LENGTH = 2048;

// Click and campaign ids: they say where a link was shared, not what it is
const TRACKING = new Set([
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "dclid",
  "msclkid",
  "yclid",
  "twclid",
  "ttclid",
  "mc_cid",
  "mc_eid",
  "igsh",
  "igshid",
  "_hsenc",
  "_hsmi",
  "mkt_tok",
  "srsltid",
]);

// Share-sheet ids that only mean something on their own site; YouTube's t
// (the start time) and list stay
const SHARE_PARAMS: [RegExp, string[]][] = [
  [/(^|\.)(youtube\.com|youtu\.be)$/, ["si", "feature", "pp"]],
  [/(^|\.)spotify\.com$/, ["si", "context"]],
  [/(^|\.)(x|twitter)\.com$/, ["s", "t"]],
];

const isTracking = (host: string, param: string) =>
  param.startsWith("utm_") ||
  TRACKING.has(param) ||
  SHARE_PARAMS.some(([site, params]) => site.test(host) && params.includes(param));

// Adds https:// (http:// for localhost) when the scheme is missing and drops
// tracking parameters; null for anything that isn't a usable http(s) URL
export const normalizeUrl = (input: unknown) => {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  // "example.com:8080" and "localhost:3000" have a port there, not a scheme
  const withScheme =
    /^[a-z][a-z\d+.-]*:/i.test(trimmed) && !/^[^:/?#]+:\d+([/?#]|$)/.test(trimmed)
      ? trimmed
      : `${/^localhost\b/i.test(trimmed) ? "http" : "https"}://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;

  // Only rewrite the query when there's something to drop: URLSearchParams
  // re-encodes everything it serializes
  const tracking = [...url.searchParams.keys()].filter((key) =>
    isTracking(url.hostname, key.toLowerCase())
  );
  for (const key of tracking) url.searchParams.delete(key);

  return url.toString();
};

export const youTubeVideo = (url: URL) => {
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") return url.pathname.slice(1).split("/")[0] || null;
  if (host !== "youtube.com") return null;
  if (url.pathname === "/watch") return url.searchParams.get("v");
  return /^\/(shorts|live|embed)\/([\w-]+)/.exec(url.pathname)?.[2] ?? null;
};

// What makes two saved links the same page: not the scheme, a "www.", a
// trailing slash, or which of YouTube's addresses a video was shared from
export const linkKey = (link: string) => {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return link;
  }

  const video = youTubeVideo(url);
  if (video) return `youtube:${video}`;

  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  return `${host}${path}${url.search}${url.hash}`;
};
