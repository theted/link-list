// Sites that have an API which gives a page's title

import { isUseful } from "./html";
import { USER_AGENT } from "./request";
import { cleanTitle } from "./text";

// oEmbed answers { title }, the Stack Exchange API { items: [{ title }] }
type Answer = { title?: unknown; items?: { title?: unknown }[] };

const getJson = async (url: string, signal: AbortSignal): Promise<Answer | null> => {
  try {
    const res = await fetch(url, {
      signal,
      // These answer directly; a redirect would lead somewhere unvetted
      redirect: "error",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) return (await res.json()) as Answer;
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

export const titleFromApi = async (url: URL, signal: AbortSignal) => {
  const api = apiUrlFor(url);
  if (!api) return null;
  const data = await getJson(api, signal);
  const title = cleanTitle(data?.title ?? data?.items?.[0]?.title);
  return isUseful(title, url) ? title : null;
};
