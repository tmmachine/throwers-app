import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import * as schema from "./schema";

function createDb() {
  const configured = process.env.DATABASE_PATH;
  const dbPath = configured
    ? isAbsolute(configured)
      ? configured
      : resolve(/* turbopackIgnore: true */ process.cwd(), configured)
    : join(process.cwd(), "data", "throwers.db");

  mkdirSync(dirname(dbPath), { recursive: true });

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  return drizzle(sqlite, { schema });
}

type DatabaseClient = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as {
  throwersDb?: DatabaseClient;
};

export function getDb(): DatabaseClient {
  if (!globalForDb.throwersDb) {
    globalForDb.throwersDb = createDb();
  }
  return globalForDb.throwersDb;
}
