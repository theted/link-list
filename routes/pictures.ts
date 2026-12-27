import express from "express";
import { isPictureKey } from "../services/pictures/key";
import { createPictureStore, type Kind } from "../services/pictures/store";
import type { FetchHooks } from "../services/title/request";
import { parseId } from "./params";

const HOUR = 3600;

const isKind = (kind: string): kind is Kind => kind === "icon" || kind === "cover";

// The icon and preview picture of a saved link: /api/pictures/12/icon?key=…
// Links are named by id, so what's saved doesn't end up in any log.
export const picturesRouter = (hooks?: FetchHooks) => {
  const router = express.Router();
  const pictureOf = createPictureStore(hooks);

  router.get("/:id/:kind", async (req, res) => {
    const id = parseId(req.params.id);
    const { kind } = req.params;

    if (id === null || !isKind(kind) || !isPictureKey(id, req.query.key)) {
      return res.status(404).json({ message: "Picture not found" });
    }

    const picture = await pictureOf(id, kind);

    // Neither is an error, so the browser's console doesn't call it one
    if (picture === "later") {
      return res.setHeader("Cache-Control", "no-store").status(202).end();
    }
    if (picture === null) {
      return res.setHeader("Cache-Control", `private, max-age=${HOUR}`).status(204).end();
    }

    res.setHeader("Cache-Control", `private, max-age=${7 * 24 * HOUR}`);
    // An SVG opened by itself is a page. This one gets to do nothing but be
    // looked at: no scripts, no requests, and no part in this site.
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox"
    );
    res.setHeader("Content-Type", picture.type);
    res.send(picture.bytes);
  });

  return router;
};
