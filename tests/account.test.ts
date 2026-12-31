import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("account restore, quota, isolation and scoped account deletion", async () => {
  const db = new PGlite();
  const run = (path: string) => db.exec(readFileSync(path, "utf8"));
  try {
    await run("tests/account.sql");
    for (const name of readdirSync("supabase/migrations")
      .filter((n) => n.endsWith(".sql"))
      .sort())
      await run("supabase/migrations/" + name);
    const [checks] = await run("supabase/account-preflight.sql");
    assert.ok(Object.values(checks.rows[0] as object).every((x) => x === true));
    await run("tests/account-check.sql");
    await run("supabase/account-rollback.sql");
    const rollback = await db.query(`
      select to_regprocedure('public.touchline_delete_self(uuid)') is null as deletion_removed,
             to_regprocedure('public.touchline_stamp()') is null as stamp_removed,
             not exists(select 1 from information_schema.columns where table_schema='public' and table_name='touchline_backups' and column_name='saved_at') as column_removed,
             (select count(*)=1 from public.touchline_backups where owner='00000000-0000-4000-8000-000000000002' and revision=1) as other_backup_retained
    `);
    assert.ok(Object.values(rollback.rows[0] as object).every(x => x === true));
  } finally {
    await db.close();
  }
});
