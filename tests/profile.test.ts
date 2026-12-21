import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("trial is private, server timed, nonrenewable and leaves recovery readable", async () => {
  const db = new PGlite(),
    a = "00000000-0000-4000-8000-000000000001",
    b = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql as $$select current_setting('test.user_id')::uuid$$;`,
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/202612210002_coach_profiles.sql",
        "utf8",
      ),
    );
    assert.deepEqual(
      (await db.query(readFileSync("supabase/profiles-preflight.sql", "utf8")))
        .rows,
      [{ isolated: true, fixed_trial: true }],
    );
    await db.exec(
      `set role authenticated;set test.user_id='${a}';insert into touchline_profiles(owner,display_name) values('${a}','test')`,
    );
    const trial = `insert into touchline_trials(owner) values('${a}')`,
      save = `insert into touchline_checkpoints values('${a}','{"version":2}')`;
    await assert.rejects(db.query(save));
    await assert.rejects(
      db.query(
        `insert into touchline_trials values('${a}',now()+interval '1 year')`,
      ),
    );
    await db.query(trial);
    await db.query(save);
    await assert.rejects(db.query(trial));
    await assert.rejects(
      db.query("update touchline_trials set expires_at=now()"),
    );
    await db.exec(`set test.user_id='${b}'`);
    for (const name of ["profiles", "trials", "checkpoints"])
      assert.equal(
        (await db.query("select * from touchline_" + name)).rows.length,
        0,
      );
    await db.exec(
      `reset role;update touchline_trials set expires_at=now()-interval '1 day';set role authenticated;set test.user_id='${a}'`,
    );
    await assert.rejects(
      db.query("update touchline_checkpoints set payload=payload"),
    );
    assert.equal(
      (await db.query("select * from touchline_checkpoints")).rows.length,
      1,
    );
    await db.exec(
      "reset role;" +
        readFileSync("supabase/profiles-rollback.sql", "utf8") +
        " set role authenticated;",
    );
    await assert.rejects(db.query("select * from touchline_profiles"));
  } finally {
    await db.close();
  }
});
