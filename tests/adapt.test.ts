import test from "node:test";
import assert from "node:assert/strict";
import {
  rescale,
  adapt,
  issues,
  alternatives,
  shortage,
  lastUsed,
  total,
  validate,
  fresh,
  type Plan,
} from "../src/data.ts";
import { library, template } from "../src/program.ts";
const en = (s: string) => s.split("|")[1] ?? s;
test("rescale hits the target exactly and keeps every block", () => {
  assert.deepEqual(rescale([10, 20, 30], 45), [8, 15, 22]);
  assert.deepEqual(rescale([1, 1, 58], 30), [1, 1, 28]);
  assert.deepEqual(rescale([5, 5], 1), [1, 1]);
  for (const target of [12, 37, 45, 59, 90, 120]) {
    const out = rescale([4, 7, 12, 15, 8, 14], target);
    assert.equal(out.length, 6);
    assert.equal(
      out.reduce((a, b) => a + b, 0),
      target,
    );
    assert.ok(out.every((n) => n >= 1 && Number.isInteger(n)));
  }
});
test("research case: 12 players for 60 min become 8 for 45 min", () => {
  const p = { ...template(1, 1, en), title: "U10", team: "U10 A" };
  const q = adapt(p, { players: 8, time: 45 }, " · 8/45");
  assert.notEqual(q.id, p.id);
  assert.equal(q.title, "U10 · 8/45");
  assert.equal(q.players, 8);
  assert.equal(q.time, 45);
  assert.equal(total(q), 45);
  assert.equal(p.players, 12);
  assert.equal(total(p), 60);
  q.blocks[0].note = "changed";
  assert.notEqual(p.blocks[0].note, "changed");
  for (const { exercise: d } of q.blocks)
    if (d && issues(d, q).spare) {
      const alt = alternatives(d, q, library);
      for (const a of alt) {
        assert.equal(a.topic, d.topic);
        assert.notEqual(a.id, d.id);
        assert.deepEqual(issues(a, q), { spare: 0, age: false });
      }
    }
  const data = { ...fresh(), draft: q, plans: [p] };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
});
test("issues explain why a drill does not fit", () => {
  const d = { ...library[0], size: 3, age: 11 };
  const p = { ...template(1, 1, en), players: 8, age: 9 };
  assert.deepEqual(issues(d, p), { spare: 2, age: true });
  assert.deepEqual(issues({ ...d, size: 4, age: 9 }, p), {
    spare: 0,
    age: false,
  });
});
test("shortage compares the peak need with the kit on hand", () => {
  const p = template(1, 1, en);
  assert.deepEqual(shortage(p), []);
  const q: Plan = { ...p, stock: { balls: 2, cones: 100 } };
  const lack = shortage(q);
  assert.ok(lack.length >= 1);
  assert.ok(lack.every((x) => x.need > x.have));
  assert.ok(lack.some((x) => x.item === "balls"));
  assert.ok(!lack.some((x) => x.item === "cones"));
  assert.throws(() =>
    validate({ ...fresh(), draft: { ...p, stock: { balls: -1 } } }),
  );
});
test("last use is reported per group and overall", () => {
  const p = template(1, 1, en);
  const id = p.blocks.find((b) => b.exercise)!.exercise!.id;
  const log = [
    { ...p, team: "U10 A", date: "2026-11-02" },
    { ...p, team: "u10 a ", date: "2026-11-20" },
    { ...p, team: "U12", date: "2026-12-01" },
  ];
  assert.deepEqual(lastUsed(log, id, "U10 A"), {
    team: "2026-11-20",
    any: "2026-12-01",
  });
  assert.deepEqual(lastUsed(log, id, ""), { team: "", any: "2026-12-01" });
  assert.deepEqual(lastUsed(log, "missing", "U12"), { team: "", any: "" });
});
