import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import "@/config/env";
import { resolveDatabaseURL } from "@/config/database";
import { logger } from "@/config/logger";

export const pool = new Pool({ connectionString: resolveDatabaseURL() });

// Node stops the process on an "error" event that has no listener. The pool replaces a lost connection by itself.
// The error holds the whole client, with its connection details, so only its message is logged.
pool.on("error", error => {
  logger.warn({ reason: error.message }, "An idle database connection was lost");
});
// A connection that is in use when it is lost also fails its query, and the caller handles that error.
pool.on("connect", client => {
  client.on("error", () => {});
});

export const db = drizzle(pool);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pg accepts query parameters of any type
export const query = (text: string, params?: any[]) => pool.query(text, params);

export type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const closeDatabase = async () => {
  await pool.end();
};
