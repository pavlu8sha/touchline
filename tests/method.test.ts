import test from "node:test";
import assert from "node:assert/strict";
import { buildSession, indexSchema } from "../src/method.ts";
import { fresh, total, validate } from "../src/data.ts";
const q = {
  team: "U10",
  date: "2026-12-14",
  age: 10,
  players: 11,
  focus: 0,
  stage: -1,
  time: 60,
};
const ru = (s: string) => s.split("|")[0];
test("age, squad, topic and duration are respected across the supported range", () => {
  for (const age of [6, 7, 8, 9, 10, 12, 13, 17])
    for (let players = 4; players <= 24; players++)
      for (let focus = 0; focus < 5; focus++) {
        const stage = players % 3,
          time = [30, 45, 100][stage];
        const { plan } = buildSession(
          { ...q, age, players, stage, time, focus },
          [],
          ru,
        );
        assert.equal(total(plan), time);
        assert.equal(plan.blocks.length, age < 8 ? 4 : 5);
        for (const b of plan.blocks) {
          assert.ok(b.min > 0);
          if (b.exercise)
            assert.ok(b.exercise.age <= age && b.exercise.size <= players);
        }
        validate({ ...fresh(), draft: plan });
      }
});
test("only a preceding completed transfer with explicit feedback advances the same team", () => {
  const { plan } = buildSession(q, [], ru);
  plan.method!.outcome = "ready";
  const next = { ...q, date: "2026-12-15" };
  const check = (p: typeof plan) => buildSession(next, [p], ru).stage;
  assert.equal(check(plan), 1);
  assert.equal(check({ ...plan, team: "U11" }), 0);
  assert.equal(check({ ...plan, date: next.date }), 0);
  assert.equal(check({ ...plan, blocks: plan.blocks.slice(0, -1) }), 0);
  plan.method!.outcome = "repeat";
  assert.equal(check(plan), 0);
  assert.throws(() => buildSession({ ...q, players: 3 }, [], ru));
  assert.throws(() => indexSchema.parse({ records: [] }));
});
