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
  } finally {
    await db.close();
  }
});
