import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchPublic } from "./request";

let server: http.Server;
let port: number;
let lastHost: string | undefined;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    lastHost = req.headers.host;
    if (req.url === "/redir-private") {
      res.writeHead(302, { Location: "http://internal.test/x" }).end();
    } else if (req.url === "/redir-ok") {
      res.writeHead(302, { Location: "/final" }).end();
    } else if (req.url === "/big") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.write(Buffer.alloc(3_000_000, "a"));
      res.end();
    } else {
      res.writeHead(200, { "Content-Type": "text/html" }).end("ok " + req.url);
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => server.close());

const read = async (stream: AsyncIterable<Uint8Array>) => {
  let n = 0;
  for await (const c of stream) n += c.length;
  return n;
};
const hooks = (find: (h: string) => Promise<{ address: string; family: number }[]>) => ({
  find,
  // Only 10.x counts as private here, so 127.0.0.1 can serve the test
  isPrivate: (ip: string) => ip.startsWith("10."),
  ports: [String(port)],
});
const local = [{ address: "127.0.0.1", family: 4 }];
const get = (url: string, h = hooks(async () => local)) =>
  fetchPublic(new URL(url), AbortSignal.timeout(3000), {}, h);

describe("fetchPublic", () => {
  it("sends the name as Host and follows same-site redirects", async () => {
    const res = await get(`http://site.test:${port}/redir-ok`);
    expect(await read(res!.body)).toBe("ok /final".length);
    expect(lastHost).toBe(`site.test:${port}`);
  });

  it("refuses a redirect to a private address", async () => {
    const find = async (h: string) =>
      h === "internal.test" ? [{ address: "10.0.0.5", family: 4 }] : local;
    expect(await get(`http://site.test:${port}/redir-private`, hooks(find))).toBeNull();
  });

  it("refuses when any answer is private, and other ports", async () => {
    const mixed = hooks(async () => [...local, { address: "10.0.0.5", family: 4 }]);
    expect(await get(`http://site.test:${port}/`, mixed)).toBeNull();
    expect(await fetchPublic(new URL(`http://site.test:${port + 1}/`), AbortSignal.timeout(3000), {}, hooks(async () => local))).toBeNull();
  });

  it("falls through a refused address to the next, IPv4 before IPv6", async () => {
    // 127.0.0.2 refuses (the server listens on 127.0.0.1 only); ::1 sorts last
    const answers = [
      { address: "::1", family: 6 },
      { address: "127.0.0.2", family: 4 },
      ...local,
    ];
    const res = await get(`http://site.test:${port}/`, hooks(async () => answers));
    expect(res?.status).toBe(200);
  });

  it("stops reading a huge body when the caller does", async () => {
    const res = await get(`http://site.test:${port}/big`);
    let n = 0;
    for await (const c of res!.body as AsyncIterable<Uint8Array>) {
      n += c.length;
      if (n >= 2_000_000) break;
    }
    res!.body.destroy();
    expect(n).toBeGreaterThanOrEqual(2_000_000);
    expect(n).toBeLessThan(3_000_000);
  });

  it("gives up when DNS outlasts the deadline", async () => {
    const slow = hooks(() => new Promise(() => {}));
    const res = await fetchPublic(new URL(`http://site.test:${port}/`), AbortSignal.timeout(100), {}, slow);
    expect(res).toBeNull();
  });
});
