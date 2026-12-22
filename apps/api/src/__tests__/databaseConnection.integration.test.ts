import { sql } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { closeDatabase, db, pool, query } from "@/db/client";

afterAll(async () => {
  await closeDatabase();
});

test("a connection lost inside a transaction fails the transaction only", async () => {
  const transaction = db.transaction(async tx => {
    const result = await tx.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`);
    await query("select pg_terminate_backend($1, 5000)", [result.rows[0].pid]);
    await tx.execute(sql`select 1`);
  });

  await expect(transaction).rejects.toThrow();
  expect((await query("select 1 as one")).rows).toEqual([{ one: 1 }]);
});

test("idle connections that are lost are replaced", async () => {
  await Promise.all([query("select pg_sleep(0.1)"), query("select pg_sleep(0.1)"), query("select pg_sleep(0.1)")]);
  const idleBefore = pool.idleCount;

  await query("select pg_terminate_backend(pid, 5000) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()");

  expect(idleBefore).toBeGreaterThan(1);
  expect((await query("select 1 as one")).rows).toEqual([{ one: 1 }]);
});
