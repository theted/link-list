// Keeps pictures in the database once they've been fetched, so a site is
// asked for its icon once and not on every visit

import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { links, pictures } from "../../db/schema";
import { normalizeUrl } from "../../shared/url";
import type { FetchHooks } from "../title/request";
import { findCover, findIcon, type Picture } from "./index";

export type Kind = "icon" | "cover";

const DAY = 86_400_000;
// Sites change their icon now and then, and a site may have been down
const REFRESH_AFTER = 60 * DAY;
const RETRY_AFTER = DAY;
// How long an answer is held back for a picture that's still being fetched. A
// browser only has so many requests under way, and saving a link needs one.
const PATIENCE_MS = 1200;
const AT_A_TIME = 4;

// Lets a few jobs run at once, and the rest wait for their turn
const createGate = (places: number) => {
  const waiting: (() => void)[] = [];
  return async <T>(work: () => Promise<T>) => {
    if (places > 0) places--;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else places++;
    }
  };
};

export const createPictureStore = (hooks: FetchHooks = {}) => {
  const gate = createGate(AT_A_TIME);
  const running = new Map<string, Promise<void>>();

  const read = async (linkId: number, kind: Kind) => {
    const [row] = await db
      .select()
      .from(pictures)
      .where(and(eq(pictures.linkId, linkId), eq(pictures.kind, kind)));
    return row;
  };

  const fetchAndKeep = async (linkId: number, kind: Kind) => {
    const [link] = await db.select({ url: links.url }).from(links).where(eq(links.id, linkId));
    const url = normalizeUrl(link?.url);
    if (!link) return;
    const find = kind === "icon" ? findIcon : findCover;
    const found: Picture | null = url ? await find(url, hooks) : null;
    const row = { type: found?.type ?? null, bytes: found?.bytes ?? null, fetchedAt: new Date() };
    await db
      .insert(pictures)
      .values({ linkId, kind, ...row })
      .onConflictDoUpdate({
        target: [pictures.linkId, pictures.kind],
        // A site that's gone keeps the picture it had
        set: {
          type: sql`coalesce(excluded.type, ${pictures.type})`,
          bytes: sql`coalesce(excluded.bytes, ${pictures.bytes})`,
          fetchedAt: row.fetchedAt,
        },
      });
  };

  // One fetch per picture, however many ask for it
  const fetchOnce = (linkId: number, kind: Kind) => {
    const id = `${kind} ${linkId}`;
    const already = running.get(id);
    if (already) return already;
    const job = gate(() => fetchAndKeep(linkId, kind))
      // As when the link was deleted in the meantime
      .catch((err: Error) => console.error("Keeping a picture:", err.message))
      .finally(() => running.delete(id));
    running.set(id, job);
    return job;
  };

  // The picture, null when there is none, or "later" while it's on its way
  return async (linkId: number, kind: Kind): Promise<Picture | null | "later"> => {
    let row = await read(linkId, kind);
    const age = row ? Date.now() - row.fetchedAt.getTime() : Infinity;

    if (row?.bytes ? age > REFRESH_AFTER : age > RETRY_AFTER) {
      const job = fetchOnce(linkId, kind);
      if (!row?.bytes) {
        const inTime = await Promise.race([
          job.then(() => true),
          new Promise<false>((resolve) => setTimeout(resolve, PATIENCE_MS, false)),
        ]);
        if (!inTime) return "later";
        row = await read(linkId, kind);
      }
    }
    return row?.type && row.bytes ? { type: row.type, bytes: row.bytes } : null;
  };
};
