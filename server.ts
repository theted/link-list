import path from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { host, port } from "./config";
import { db } from "./db";
import { createApp } from "./routes/app";

const __dirname = path.dirname(new URL(import.meta.url).pathname);

await migrate(db, { migrationsFolder: path.join(__dirname, "db", "migrations") });

createApp(path.join(__dirname, "dist")).listen(port, host, (error) => {
  if (error) throw error;
  console.log(`Server running @ port ${port}`);
});
