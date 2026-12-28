import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import { sql } from "drizzle-orm";
import express, { type NextFunction, type Request, type Response } from "express";
import { db } from "../db";
import { securityHeaders } from "../middleware/headers";
import { validateToken } from "../middleware/jwt";
import { byAddress, byUser, rateLimit } from "../middleware/limit";
import type { FetchHooks } from "../services/title/request";
import authRouter from "./auth";
import categoriesRouter from "./categories";
import linksRouter from "./links";
import { picturesRouter } from "./pictures";

const MINUTE = 60_000;

// Reading is cheap; saving a link makes the server fetch a page
const slowDownChanges = () => {
  const limit = rateLimit({
    max: 120,
    windowMs: MINUTE,
    key: byUser,
    message: "That's a lot of changes at once. Wait a minute, then try again.",
  });
  return (req: Request, res: Response, next: NextFunction) =>
    req.method === "GET" ? next() : limit(req, res, next);
};

// The whole server except for listening, so tests can run it on any port.
// `dist` is the built frontend; `hooks` are only for tests.
export const createApp = (dist: string, hooks?: FetchHooks) => {
  const app = express();
  const index = path.join(dist, "index.html");
  const html = fs.existsSync(index) ? fs.readFileSync(index, "utf8") : "";

  app.disable("x-powered-by");
  // nginx on the same machine passes the visitor's address on
  app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]);

  app.use(securityHeaders(html));
  // The app and its API share an origin; only a local dev server doesn't
  app.use(cors({ origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ }));
  app.use(express.json());
  // No body at all reads the same as an empty one
  app.use((req, _res, next) => {
    req.body ??= {};
    next();
  });
  app.use(express.static(dist));

  // For vitals, once a minute (so above the request log): the server runs and reaches its database
  app.get("/api/health", async (_req, res) => {
    try {
      await db.execute(sql`select 1`);
      res.json({ ok: true });
    } catch (err) {
      console.error("Health check:", err);
      res.status(503).json({ ok: false });
    }
  });

  // Above the request log too: a page of the list asks for dozens
  app.use("/api/pictures", picturesRouter(hooks));

  app.use((req, _res, next) => {
    // The path only: a query can hold a link someone is saving
    console.log(req.method, req.path);
    next();
  });

  const changes = slowDownChanges();
  app.use("/api/links", validateToken, changes, linksRouter);
  app.use("/api/categories", validateToken, changes, categoriesRouter);
  app.use(
    "/api/auth",
    rateLimit({
      max: 30,
      windowMs: MINUTE,
      key: byAddress,
      message: "Too many sign-ins from here. Wait a minute, then try again.",
    }),
    authRouter
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Not found" });
  });

  // Express only treats a handler as an error handler when it takes four arguments
  app.use(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
      // Body that isn't JSON, or too much of it: the sender's mistake, not ours
      if (err.status && err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ message: "The server couldn't read that request" });
      }
      console.error(err);
      res.status(500).json({ message: "Something went wrong on the server" });
    }
  );

  app.get("/{*path}", (_req, res) => {
    // From a root, or a dot in a folder above it counts as a hidden file
    res.sendFile("index.html", { root: dist });
  });

  return app;
};
