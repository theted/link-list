// Fetching what people save, without being led to anywhere private

import { lookup } from "node:dns/promises";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { pipeline, type Readable } from "node:stream";
import zlib from "node:zlib";
import { isPrivateAddress } from "./address";

export const USER_AGENT = "Mozilla/5.0 (compatible; link-list/1.0)";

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

// `url` is where the redirects ended
type Page = { url: URL; status: number; headers: IncomingMessage["headers"]; body: Readable };

// Overridable for tests only
export type FetchHooks = {
  find?: (host: string) => Promise<Answer[]>;
  isPrivate?: (ip: string) => boolean;
  ports?: string[];
};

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
  hooks: FetchHooks = {}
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
    return { url, status, headers: res.headers, body };
  }
  return null;
};
