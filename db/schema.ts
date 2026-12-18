import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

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
