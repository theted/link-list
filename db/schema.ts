import {
  customType,
  pgTable,
  primaryKey,
  serial,
  text,
  varchar,
  integer,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 256 }),
    // Stored trimmed and lower-cased (routes/auth.ts)
    email: varchar("email", { length: 256 }),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)]
);

export const links = pgTable("links", {
  id: serial("id").primaryKey(),
  // text, not varchar(256): real links (maps, shops, searches) run longer;
  // shared/url.ts caps them
  url: text("url"),
  title: varchar("title", { length: 256 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  userId: integer("user_id").references(() => users.id),
  categoryId: integer("category_id").references(() => categories.id),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 256 }),
  userId: integer("user_id").references(() => users.id),
});

// Site icons and preview pictures of saved pages, fetched when they're first
// asked for (services/pictures). Only a cache: it can be emptied at any time,
// and a link takes its pictures along when it's deleted.
export const pictures = pgTable(
  "pictures",
  {
    linkId: integer("link_id")
      .notNull()
      .references(() => links.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 8, enum: ["icon", "cover"] }).notNull(),
    // Both null when the site had none to give
    type: varchar("type", { length: 64 }),
    bytes: bytea("bytes"),
    fetchedAt: timestamp("fetched_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.linkId, t.kind] })]
);
