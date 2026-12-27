import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// An idle connection can drop (Postgres restarts). The pool replaces it, but
// without a listener Node treats the event as a crash.
pool.on("error", (err) => console.error("Lost a database connection:", err.message));

export const db = drizzle(pool);
