import { API_URL } from "@/constants";
import { linkKey, normalizeUrl } from "../shared/url";

// JWT helpers
export const authenticate = async (credential?: string) => {
  return fetch(`${API_URL}/auth`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ credential }),
  }).then((res) => res.json());
};

export const getToken = () => localStorage.getItem("token");

export const validateToken = (token: string) => {
  const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const parsedToken = JSON.parse(atob(base64));
  const expired = Date.now() >= parsedToken.exp * 1000;
  return { expired, parsedToken };
};

// The server normalizes links the same way, so duplicates match
export { linkKey, normalizeUrl };

// Every link is saved with http or https; anything else in an old row is
// repaired when it's only missing its scheme, and otherwise isn't a link
export const safeHref = (url: string) =>
  /^https?:\/\//i.test(url) ? url : (normalizeUrl(url) ?? undefined);

// True when a key or paste event belongs to a text field, not the page
export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export const plural = (links: number) => (links === 1 ? "1 link" : `${links} links`);

export const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// Shows the URL without its scheme, which is noise when skimming a list
export const displayUrl = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
