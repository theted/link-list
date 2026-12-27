// The API against a real Postgres. Runs only when TEST_DATABASE_URL names a
// database that may be written to:
//   docker run -d --rm -p 127.0.0.1:5433:5432 -e POSTGRES_PASSWORD=test postgres:15-alpine
//   TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:5433/postgres npm test
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

// Whatever came back; each test looks at the part it's about
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;

describe.skipIf(!url)("the API", () => {
  let server: Server;
  let base: string;
  let close: () => Promise<void>;
  const tokens = { ann: "", bo: "" };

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
    server = createApp(dist).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = async () => {
      server.close();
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
});
