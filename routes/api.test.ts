// The API against a real Postgres. Runs only when TEST_DATABASE_URL names a
// database that may be written to:
//   docker run -d --rm -p 127.0.0.1:5433:5432 -e POSTGRES_PASSWORD=test postgres:15-alpine
//   TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:5433/postgres npm test
import http, { type Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SVG } from "../services/pictures/samples";

const url = process.env.TEST_DATABASE_URL;

// Whatever came back; each test looks at the part it's about
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;

describe.skipIf(!url)("the API", () => {
  let server: Server;
  let base: string;
  let close: () => Promise<void>;
  const tokens = { ann: "", bo: "" };

  // Stands in for every site there is. Whoever asks for /slow waits until
  // `answer` is called.
  let sites: Server;
  let siteUrl: string;
  let asked: string[] = [];
  let answer = () => {};

  const call = async (who: keyof typeof tokens | null, method: string, at: string, body?: unknown) => {
    const res = await fetch(`${base}/api/${at}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(who && { Authorization: `Bearer ${tokens[who]}` }),
      },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, headers: res.headers, data: (await res.json()) as Data };
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.AUTH_SECRET ??= "test-secret-test-secret-test-secret-1";
    process.env.GOOGLE_CLIENT_ID ??= "test";
    const { db, pool } = await import("../db");
    const { users } = await import("../db/schema");
    const { signToken } = await import("../middleware/jwt");
    const { createApp } = await import("./app");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");

    await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "../db/migrations") });
    for (const who of ["ann", "bo"] as const) {
      const email = `${who}-${Date.now()}@example.test`;
      const [user] = await db.insert(users).values({ email, name: who }).returning();
      tokens[who] = signToken({ id: user.id, email, name: who });
    }
    const dist = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "link-list-")), ".hidden", "dist");
    fs.mkdirSync(dist, { recursive: true });
    fs.writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>the app</title>");
    sites = http.createServer((req, res) => {
      const host = req.headers.host!.split(":")[0];
      asked.push(host + req.url);
      const icon = () => res.writeHead(200, { "Content-Type": "image/svg+xml" }).end(SVG);
      if (host === "bare.test" || req.url !== "/favicon.ico") res.writeHead(404).end();
      else if (host === "slow.test") answer = icon;
      else icon();
    });
    await new Promise<void>((r) => sites.listen(0, "127.0.0.1", r));
    const sitePort = String((sites.address() as AddressInfo).port);
    siteUrl = `http://site.test:${sitePort}/`;
    server = createApp(dist, {
      find: async () => [{ address: "127.0.0.1", family: 4 }],
      isPrivate: () => false,
      ports: [sitePort],
    }).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = async () => {
      server.close();
      sites.close();
      await pool.end();
    };
  });
  afterAll(() => close?.());

  // Giving a title keeps the server from fetching the page
  const save = (who: "ann" | "bo", more: object = {}) =>
    call(who, "POST", "links", { url: "https://example.com/a", title: "A", ...more });

  it("answers every page's address with the app, but not the API's", async () => {
    for (const at of ["/", "/categories/3", "/save", "/nowhere/at/all"]) {
      const res = await fetch(base + at);
      expect([at, res.status, (await res.text()).includes("the app")]).toEqual([at, 200, true]);
    }
    expect((await call("ann", "GET", "nowhere")).status).toBe(404);
  });

  it("reports its health to anyone", async () => {
    expect(await call(null, "GET", "health")).toMatchObject({ status: 200, data: { ok: true } });
  });

  it("answers a request without a body", async () => {
    for (const [method, at] of [["POST", "links"], ["POST", "categories"], ["PATCH", "links/1"]]) {
      expect([method, at, (await call("ann", method, at)).status]).toEqual([method, at, 400]);
    }
  });

  it("asks for a session", async () => {
    expect((await call(null, "GET", "links")).status).toBe(401);
    expect((await call(null, "GET", "categories")).status).toBe(401);
  });

  it("keeps people's links and categories apart", async () => {
    const category = (await call("ann", "POST", "categories", { name: "Mine" })).data;
    const link = (await save("ann", { category: category.id })).data;
    expect(link).toMatchObject({ title: "A", categoryId: category.id });

    expect((await call("bo", "GET", `categories/${category.id}`)).status).toBe(404);
    expect((await call("bo", "PATCH", `links/${link.id}`, { title: "B" })).status).toBe(404);
    expect((await call("bo", "DELETE", `links/${link.id}`)).status).toBe(404);
    expect((await call("bo", "DELETE", `categories/${category.id}`)).status).toBe(404);
    expect((await save("bo", { category: category.id })).status).toBe(404);
    const bos = (await call("bo", "GET", "links")).data;
    expect(bos.some((l: { id: number }) => l.id === link.id)).toBe(false);
  });

  it("only saves web addresses", async () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "hello", "", null, 4]) {
      expect((await save("ann", { url: bad })).status, String(bad)).toBe(400);
    }
  });

  it("puts a deleted link back where it was", async () => {
    const createdAt = "2025-03-01T10:20:30.400Z";
    expect((await save("ann", { createdAt })).data.createdAt).toBe(createdAt);
    for (const wrong of [undefined, null, "soon", 5, "2999-01-01T00:00:00Z"]) {
      const { data } = await save("ann", { createdAt: wrong });
      expect(Math.abs(Date.now() - Date.parse(data.createdAt)), String(wrong)).toBeLessThan(60_000);
    }
  });

  it("answers 404 for ids that can't exist and 400 for bodies it can't read", async () => {
    expect((await call("ann", "DELETE", "links/99999999999")).status).toBe(404);
    expect((await call("ann", "PATCH", "links/1.5", { title: "x" })).status).toBe(404);
    expect((await save("ann", { category: 99999999999 })).status).toBe(404);
    expect((await call("ann", "POST", "links", "{nope")).status).toBe(400);
  });

  it("stores titles and names with characters Postgres refuses", async () => {
    expect((await save("ann", { title: "a\u0000b" })).data.title).toBe("ab");
    expect((await call("ann", "POST", "categories", { name: "c\u0000d" })).data.name).toBe("cd");
  });

  it("sends its security headers", async () => {
    const { headers } = await call("ann", "GET", "links");
    expect(headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-powered-by")).toBeNull();
    expect(headers.get("access-control-allow-origin")).toBeNull();
  });

  describe("a link's pictures", () => {
    const picture = (link: Data, kind = "icon", key = link.pictureKey) =>
      fetch(`${base}/api/pictures/${link.id}/${kind}?key=${key}`);
    const saveSite = async (host: string, path = "") =>
      (await save("ann", { url: siteUrl.replace("site.test", host) + path })).data;

    it("come with a key to them, wherever the link is sent", async () => {
      const { data: category } = await call("ann", "POST", "categories", { name: "Pictured" });
      const link = (await save("ann", { category: category.id })).data;
      expect(link.pictureKey).toMatch(/^[\w-]{22}$/);
      const listed = (await call("ann", "GET", "links")).data.find((l: Data) => l.id === link.id);
      const inCategory = (await call("ann", "GET", `categories/${category.id}`)).data.links[0];
      const renamed = (await call("ann", "PATCH", `links/${link.id}`, { title: "B" })).data;
      for (const same of [listed, inCategory, renamed]) expect(same.pictureKey).toBe(link.pictureKey);
    });

    it("are fetched once, and then kept", async () => {
      const link = await saveSite("once.test");
      asked = [];
      const [first, second] = await Promise.all([picture(link), picture(link)]);
      const third = await picture(link);
      for (const res of [first, second, third]) {
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("image/svg+xml");
        expect(await res.text()).toBe(SVG);
      }
      expect(asked).toEqual(["once.test/", "once.test/favicon.ico"]);
    });

    it("can do nothing but be looked at", async () => {
      const res = await picture(await saveSite("once.test"));
      const policy = res.headers.get("content-security-policy")!;
      expect(policy).toContain("default-src 'none'");
      expect(policy).toMatch(/(^|; )sandbox(;|$)/);
      expect(policy).not.toContain("script-src");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("cache-control")).toContain("private");
    });

    it("need the link's own key", async () => {
      const [link, other] = [await saveSite("once.test"), await saveSite("once.test")];
      asked = [];
      for (const wrong of ["", "x", other.pictureKey, link.pictureKey + "x"]) {
        expect((await picture(link, "icon", wrong)).status, wrong).toBe(404);
      }
      expect((await picture(link, "title")).status).toBe(404);
      expect((await picture({ ...link, id: "1.5" })).status).toBe(404);
      expect(asked).toEqual([]);
    });

    it("are remembered as missing when a site has none", async () => {
      const link = await saveSite("bare.test");
      expect((await picture(link)).status).toBe(204);
      asked = [];
      expect((await picture(link)).status).toBe(204);
      expect(asked).toEqual([]);
    });

    it("don't keep anyone waiting for a slow site", async () => {
      const link = await saveSite("slow.test");
      const start = performance.now();
      const res = await picture(link);
      expect(performance.now() - start).toBeLessThan(3000);
      expect(res.status).toBe(202);
      expect(res.headers.get("cache-control")).toBe("no-store");
      answer();
      await expect.poll(async () => (await picture(link)).status, { timeout: 4000 }).toBe(200);
    });

    it("go when the link goes, by itself or with its category", async () => {
      const { db } = await import("../db");
      const { pictures } = await import("../db/schema");
      const { inArray } = await import("drizzle-orm");
      const { data: category } = await call("ann", "POST", "categories", { name: "Going" });
      const alone = await saveSite("once.test");
      const inside = (await save("ann", { url: siteUrl, category: category.id })).data;
      const kept = () =>
        db.$count(pictures, inArray(pictures.linkId, [alone.id, inside.id]));
      for (const link of [alone, inside]) expect((await picture(link)).status).toBe(200);
      expect(await kept()).toBe(2);

      expect((await call("ann", "DELETE", `links/${alone.id}`)).status).toBe(200);
      expect((await call("ann", "DELETE", `categories/${category.id}`)).status).toBe(200);
      expect(await kept()).toBe(0);
      expect((await picture(alone)).status).toBe(204);
    });
  });
});
