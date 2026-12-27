import express from "express";
import { db } from "../db";
import { and, desc, eq } from "drizzle-orm";
import { categories as categorySchema, links as linkSchema } from "../db/schema";
import { withPictureKey } from "../services/pictures/key";
import { fetchTitle, tidyTitle } from "../services/title";
import { MAX_URL_LENGTH, normalizeUrl } from "../shared/url";
import { parseId } from "./params";

const router = express.Router();

// Resolves a category id the user owns: undefined when none was given, null
// when it isn't theirs
const ownedCategoryId = async (category: unknown, userId: number) => {
  if (category === undefined || category === null || category === "") {
    return undefined;
  }

  const id = parseId(category);
  if (id === null) return null;

  const [owned] = await db
    .select({ id: categorySchema.id })
    .from(categorySchema)
    .where(and(eq(categorySchema.id, id), eq(categorySchema.userId, userId)));

  return owned ? owned.id : null;
};

// A deleted link that's put back keeps the date it was saved: any moment up
// to now. Without one, or with something else, it's saved now.
const parseSavedAt = (value: unknown) => {
  const date = typeof value === "string" ? new Date(value) : null;
  const time = date?.getTime() ?? NaN;
  return time > 0 && time <= Date.now() ? date! : undefined;
};

router.get("/", async (_, res) => {
  const links = await db
    .select()
    .from(linkSchema)
    .where(eq(linkSchema.userId, res.locals.user.id))
    .orderBy(desc(linkSchema.createdAt), desc(linkSchema.id));
  res.json(links.map(withPictureKey));
});

router.post("/", async (req, res) => {
  const userId = res.locals.user.id;
  const url = normalizeUrl(req.body.url);

  if (!url) {
    return res
      .status(400)
      .json({ message: "That doesn't look like a web address" });
  }

  if (url.length > MAX_URL_LENGTH) {
    return res.status(400).json({
      message: `Links can be at most ${MAX_URL_LENGTH} characters long`,
    });
  }

  const categoryId = await ownedCategoryId(req.body.category, userId);

  if (categoryId === null) {
    return res.status(404).json({ message: "Category not found" });
  }

  // A title is passed back when a deleted link is restored
  const given = typeof req.body.title === "string" ? tidyTitle(req.body.title) : null;
  const title = given ?? (await fetchTitle(url));
  const [link] = await db
    .insert(linkSchema)
    .values({
      url,
      title,
      categoryId: categoryId ?? null,
      userId,
      createdAt: parseSavedAt(req.body.createdAt),
    })
    .returning();
  res.json(withPictureKey(link));
});

// Renames a link or moves it. An empty title means "the page's own title",
// fetched again, which also mends links saved while a site was down.
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  const userId = res.locals.user.id;
  const changes: { title?: string | null; categoryId?: number | null } = {};

  if (id === null) {
    return res.status(404).json({ message: "Link not found" });
  }

  if ("title" in req.body) {
    const { title } = req.body;
    if (title !== null && typeof title !== "string") {
      return res.status(400).json({ message: "Title must be text" });
    }

    const given = title && tidyTitle(title);
    if (given) {
      changes.title = given;
    } else {
      const [link] = await db
        .select({ url: linkSchema.url })
        .from(linkSchema)
        .where(and(eq(linkSchema.id, id), eq(linkSchema.userId, userId)));
      if (!link?.url) {
        return res.status(404).json({ message: "Link not found" });
      }
      changes.title = await fetchTitle(link.url);
    }
  }

  if ("category" in req.body) {
    const categoryId = await ownedCategoryId(req.body.category, userId);
    if (categoryId === null) {
      return res.status(404).json({ message: "Category not found" });
    }
    changes.categoryId = categoryId ?? null;
  }

  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ message: "Nothing to change" });
  }

  const [link] = await db
    .update(linkSchema)
    .set(changes)
    .where(and(eq(linkSchema.id, id), eq(linkSchema.userId, userId)))
    .returning();

  if (!link) {
    return res.status(404).json({ message: "Link not found" });
  }

  res.json(withPictureKey(link));
});

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(404).json({ message: "Link not found" });
  }

  const [link] = await db
    .delete(linkSchema)
    .where(and(eq(linkSchema.id, id), eq(linkSchema.userId, res.locals.user.id)))
    .returning();

  if (!link) {
    return res.status(404).json({ message: "Link not found" });
  }

  res.json(link);
});

export default router;
