import test from "node:test";
import assert from "node:assert/strict";
import { academy } from "../src/academy.ts";
import { validate, fresh } from "../src/data.ts";
import { decide } from "../src/sync.ts";
test("academy v1 contains 25 activities with 8 constraints and consistent equipment", () => {
  assert.equal(academy.length, 200);
  validate({ ...fresh(), own: academy });
  assert.equal(new Set(academy.map((a) => a.name)).size, 200);
  assert.equal(new Set(academy.map((a) => a.rules)).size, 200);
  for (const d of academy) {
    const items = d.frames[0];
    assert.equal(
      items.filter((a) => a.type === "red" || a.type === "blue").length,
      d.size,
    );
    assert.equal(items.filter((a) => a.type === "goal").length, d.goals);
    assert.equal(items.filter((a) => a.type === "cone").length, d.cones);
    assert.ok(d.name.includes("|") && d.rules.includes("|"));
  }
});
test("cloud never replaces divergent or unreadable workspaces automatically", () => {
  const a = validate(fresh()),
    b = structuredClone(a),
    c = structuredClone(a);
  b.draft.title = "second";
  c.draft.title = "third";
  const base = JSON.stringify(a),
    remote = { revision: 2, payload: b };
  assert.equal(decide(null, a, null), "push");
  assert.equal(decide(null, a, remote), "conflict");
  assert.equal(decide(base, b, remote), "clean");
  assert.equal(decide(base, a, remote), "pull");
  assert.equal(decide(base, c, remote), "conflict");
  assert.equal(decide(base, c, { revision: 3, payload: a }), "push");
  assert.equal(decide(base, a, null), "conflict");
  assert.throws(() => decide(base, a, { revision: 1, payload: {} }));
});
