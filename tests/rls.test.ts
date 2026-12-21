import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("private backups deny anonymous and cross-account access, reject stale revisions", async () => {
  const db = new PGlite();
  const a = "00000000-0000-4000-8000-000000000001",
    b = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.user_id')::uuid$$;`);
    await db.exec(
      readFileSync("supabase/migrations/202612210001_backups.sql", "utf8"),
    );
    const checks = await db.query(
      readFileSync("supabase/preflight.sql", "utf8"),
    );
    assert.equal(checks.rows.length, 1);
    assert.ok(Object.values(checks.rows[0]).every((x) => x === true));
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from touchline_backups"));
    await db.exec(
      `set role authenticated; set test.user_id='${a}';insert into touchline_backups values ('${a}',1,'{"version":2}')`,
    );
    const write = () =>
      db.query(
        "update touchline_backups set revision=2 where revision=1 returning revision",
      );
    assert.equal((await write()).rows.length, 1);
    assert.equal((await write()).rows.length, 0);
    await db.exec(`set test.user_id='${b}'`);
    assert.deepEqual(
      (await db.query("select * from touchline_backups")).rows,
      [],
    );
    assert.equal(
      (
        await db.query(
          "update touchline_backups set revision=3 returning revision",
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        `insert into touchline_backups values ('${a}',1,'{"version":2}')`,
      ),
    );
    await db.exec("reset role");
    await db.exec(readFileSync("supabase/rollback.sql", "utf8"));
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from touchline_backups"));
  } finally {
    await db.close();
  }
});
