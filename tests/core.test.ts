import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  validate,
  migrate,
  interpolate,
  completed,
  total,
  inventory,
  base,
} from "../src/data.ts";
import { template } from "../src/program.ts";
test("all age paths balance time, fit the sample group and survive backup", () => {
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const p = template(i, j, (s) => s.split("|")[0]);
      assert.equal(total(p), p.time);
      for (const { exercise } of p.blocks)
        if (exercise) assert.equal(p.players % exercise.size, 0);
      const data = { ...fresh(), draft: p, plans: [p] };
      assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
    }
});
test("legacy library, plans and log survive upgrade", () => {
  const plan = {
    title: "A",
    goal: "B",
    age: 10,
    time: 60,
    players: 12,
    blocks: [{ id: "mine-1", min: 10, note: "" }],
  };
  const own = [
    {
      id: "mine-1",
      age: 9,
      topic: 1,
      min: 12,
      level: 1,
      name: "Test",
      rules: "Run",
      goal: "Pass",
      field: "12x10",
      size: 2,
      team: "5,15",
      opponents: "20,30",
      run: "",
      pass: "5,15 20,30",
      markers: "",
      ball: "",
      nets: "",
      bibs: 1,
      cones: 2,
      balls: 1,
      goals: 0,
      cue: "",
      easy: "",
      hard: "",
    },
  ];
  const v = migrate(
    JSON.stringify({
      own,
      log: [{ plan, team: "T", day: "2026-01-01", review: "Test" }],
    }),
    JSON.stringify([plan]),
  );
  assert.deepEqual(v.plans[0].blocks[0].exercise, v.own[0]);
  assert.equal(v.log[0].date, "2026-01-01");
  assert.throws(() => migrate(null, JSON.stringify([plan])));
  assert.throws(() => validate({ ...v, plans: [plan, { ...plan }] }));
});
test("motion follows identity and preserves both frames", () => {
  const a = base[0].frames[0],
    b = a.map((o) => ({ ...o, x: o.x + 8 })).reverse();
  assert.equal(interpolate(a, b, 0.5)[0].x, a[0].x + 4);
  assert.deepEqual(interpolate(a, b, 1), b);
  assert.throws(() =>
    validate({
      ...fresh(),
      own: [{ ...base[0], frames: [[{ ...a[0], y: 400 }]] }],
    }),
  );
});
test("actual sessions are independent and account for skipped blocks", () => {
  const p = { ...template(1, 1, (s) => s), date: "2020-01-01" };
  const q = completed(p, [0, 9, 10, 0, 0, 0]);
  assert.equal(total(q), 19);
  assert.equal(inventory(q).balls, 6);
  q.blocks[0].note = "different";
  assert.notEqual(p.blocks[1].note, "different");
  assert.throws(() => completed(p, [0, 0, 0, 0, 0, 0]));
});
import { weekPlans } from "../src/program.ts";
test("36 weekly scenarios preserve age, timing, roles and year boundaries", () => {
  for (let g = 0; g < 3; g++)
    for (let w = 0; w < 12; w++) {
      const plans = weekPlans(
        g,
        w,
        "2026-12-30",
        "test",
        (s) => s.split("|")[1],
      );
      assert.deepEqual(
        plans.map((p) => p.date),
        ["2026-12-30", "2027-01-01", "2027-01-03"],
      );
      for (const p of plans) {
        assert.ok(p.blocks[2].exercise);
        assert.equal(p.time, total(p));
        for (const { exercise: d } of p.blocks)
          if (d) {
            assert.ok(d.age <= p.age);
            assert.equal(p.players % d.size, 0);
          }
      }
    }
});
import { sessions, sample } from "../src/club.ts";
test("club samples are editable snapshots with exact block totals", () => {
  const expected = [57, 50, 50, 50, 55, 75];
  assert.equal(sessions.length, 6);
  for (const [i, n] of expected.entries()) {
    const p = sample(i, (s) => s.split("|")[0]);
    assert.equal(total(p), n);
    assert.equal(p.time, n);
    assert.equal(validate({ ...fresh(), draft: p }).draft.club, "FC KickStart");
    for (const { exercise: d } of p.blocks) {
      assert.ok(d);
      assert.equal(
        d.frames[0].filter((x) => x.type === "red" || x.type === "blue").length,
        d.size,
      );
    }
  }
});
