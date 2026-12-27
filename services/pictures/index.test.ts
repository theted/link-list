import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FetchHooks } from "../title/request";
import { findCover, findIcon } from "./index";
import { png, SVG } from "./samples";

// Every site there is, by "host/path". Only this machine is ever asked.
type Reply = { type?: string; body?: string | Buffer; to?: string; status?: number };
let web: Record<string, Reply> = {};
let asked: string[] = [];
let server: http.Server;
let port: number;
let hooks: FetchHooks;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const at = req.headers.host!.split(":")[0] + req.url;
    asked.push(at);
    const { type = "text/html", body = "", to, status = 200 } = web[at] ?? { status: 404 };
    if (to) res.writeHead(302, { Location: to }).end();
    else res.writeHead(status, { "Content-Type": type }).end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
  hooks = {
    find: async (host) => [{ address: host === "inside.test" ? "10.0.0.5" : "127.0.0.1", family: 4 }],
    isPrivate: (ip) => ip.startsWith("10."),
    ports: [String(port)],
  };
});
afterAll(() => server.close());
beforeEach(() => {
  asked = [];
});

const at = (address: string) => `http://${address.replace("/", `:${port}/`)}`;
const icon = (address: string) => findIcon(at(address), hooks);
const cover = (address: string) => findCover(at(address), hooks);
const image = (body: Buffer | string = png(64, 64), type = "image/png"): Reply => ({ type, body });

describe("findIcon", () => {
  it("takes the one the site's home page names", async () => {
    web = {
      "a.test/": { body: `<link rel="icon" href="/i.svg">` },
      "a.test/i.svg": image(SVG, "image/svg+xml"),
      "a.test/favicon.ico": image(),
    };
    const found = await icon("a.test/some/page");
    expect(found?.type).toBe("image/svg+xml");
    expect(found?.bytes.toString()).toBe(SVG);
    expect(asked).toEqual(["a.test/", "a.test/i.svg"]);
  });

  it("goes by what the file is, not by what it's called", async () => {
    web = {
      "a.test/": { body: `<link rel="icon" sizes="64x64" href="/i.png">` },
      "a.test/i.png": image("<!doctype html><script>alert(1)</script>"),
      "a.test/favicon.ico": image(SVG, "image/x-icon"),
    };
    expect((await icon("a.test/"))?.type).toBe("image/svg+xml");
  });

  it("tries the usual address when the page names none, or can't be read", async () => {
    web = { "a.test/": { status: 403 }, "a.test/favicon.ico": image() };
    expect(await icon("a.test/x")).not.toBeNull();
  });

  it("doesn't take the icon of the page people are sent to for signing in", async () => {
    web = {
      "docs.test/": { to: at("login.test/") },
      "login.test/": { body: `<link rel="icon" href="/login.svg">` },
      "login.test/login.svg": image(SVG.replace("M0", "M1")),
      "docs.test/favicon.ico": image(SVG),
    };
    expect((await icon("docs.test/d/1"))?.bytes.toString()).toBe(SVG);
  });

  it("asks the page itself when the address has no home page", async () => {
    web = {
      "pages.test/project/": { body: `<link rel="icon" href="icon.svg">` },
      "pages.test/project/icon.svg": image(SVG),
    };
    expect(await icon("pages.test/project/")).not.toBeNull();
  });

  it("reads an icon written out in the page", async () => {
    web = { "a.test/": { body: `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(SVG)}">` } };
    expect((await icon("a.test/"))?.bytes.toString()).toBe(SVG);
    web = { "a.test/": { body: `<link rel="icon" href="data:image/png;base64,${png(16, 16).toString("base64")}">` } };
    expect(await icon("a.test/")).not.toBeNull();
    web = { "a.test/": { body: `<link rel="icon" href="data:image/png,%zz">` } };
    expect(await icon("a.test/")).toBeNull();
  });

  it("never reaches a private address, named or redirected to", async () => {
    web = {
      "a.test/": { body: `<link rel="icon" sizes="64x64" href="${at("inside.test/i.png")}"><link rel="icon" href="/r">` },
      "a.test/r": { to: at("inside.test/i.png") },
      "inside.test/i.png": image(),
    };
    expect(await icon("a.test/")).toBeNull();
    expect(asked.filter((a) => a.startsWith("inside"))).toEqual([]);
  });

  it("gives up on one that's too large", async () => {
    web = { "a.test/favicon.ico": image(Buffer.concat([png(64, 64), Buffer.alloc(600_000)])) };
    expect(await icon("a.test/")).toBeNull();
  });
});

describe("findCover", () => {
  it("takes the picture the page is shared with", async () => {
    web = {
      "a.test/post": { body: `<meta property="og:image" content="/cover.png">` },
      "a.test/cover.png": image(png(400, 210)),
    };
    expect(await cover("a.test/post")).not.toBeNull();
  });

  it("tries the next when the first is gone, and takes no drawings", async () => {
    web = {
      "a.test/post": {
        body: `<meta property="og:image" content="/gone.png"><meta name="twitter:image" content="/cover.png">`,
      },
      "a.test/cover.png": image(png(400, 210)),
    };
    expect(await cover("a.test/post")).not.toBeNull();
    web["a.test/cover.png"] = image(SVG);
    expect(await cover("a.test/post")).toBeNull();
  });

  it("takes a link to a picture as its own cover", async () => {
    web = { "a.test/photo.png": image(png(400, 210)) };
    expect(await cover("a.test/photo.png")).not.toBeNull();
  });
});
