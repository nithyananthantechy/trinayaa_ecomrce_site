import { defineConfig } from "drizzle-kit";

// NOTE: TRINAYAA runtime uses Node's built-in SQLite (node:sqlite) in server/db.ts
// with automatic non-destructive schema initialization (CREATE TABLE IF NOT EXISTS / safeAlter).
// drizzle/schema.ts is a legacy MySQL-typed schema retained for TypeScript model types.
const connectionString = process.env.DATABASE_URL || "";
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run drizzle commands");
}
if (
  connectionString.startsWith("file:") ||
  connectionString.startsWith("sqlite:") ||
  connectionString.endsWith(".db")
) {
  throw new Error(
    "Incompatible Drizzle target: TRINAYAA runtime uses node:sqlite (server/db.ts), whereas drizzle/schema.ts uses mysql-core. Do not run MySQL drizzle-kit migrations against the SQLite database."
  );
}

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
