import test from "node:test";
import assert from "node:assert/strict";
import {
  actual,
  begin,
  clock,
  elapsed,
  extend,
  go,
  pause,
  resume,
} from "../src/live.ts";
import { fresh, readPlan } from "../src/data.ts";
const min = 60_000;
const plan = {
  ...fresh().draft,
  title: "Test",
  blocks: [
    { note: "A", min: 5 },
    { note: "B", min: 10 },
    { note: "C", min: 5 },
  ],
};
test("time survives pause, block changes and going back", () => {
  let l = begin(plan, 0);
  assert.equal(elapsed(l, 2 * min), 2 * min);
  l = pause(l, 2 * min);
  assert.equal(elapsed(l, 9 * min), 2 * min);
  assert.equal(pause(l, 9 * min).spent[0], 2 * min);
  l = resume(l, 10 * min);
  assert.equal(resume(l, 11 * min), l);
  l = go(l, 1, 13 * min);
  assert.equal(l.spent[0], 5 * min);
  assert.equal(elapsed(l, 14 * min), min);
  l = go(l, 0, 14 * min);
  assert.equal(elapsed(l, 15 * min), 6 * min);
  assert.equal(go(l, -1, 0), l);
  assert.equal(go(l, 3, 0), l);
  assert.deepEqual(actual(l, 15 * min), [6, 1, 0]);
});
test("journal minutes: skipped blocks are zero, short ones count", () => {
  let l = go(begin(plan, 0), 1, 10_000);
  l = go(l, 2, 40_000);
  assert.deepEqual(actual(l, 40_000 + 400 * min), [0, 1, 180]);
  assert.equal(elapsed(begin(plan, 5000), 0), 0);
});
test("extending changes only the current block of the copy", () => {
  const l = extend(go(begin(plan, 0), 1, 0), 1);
  assert.deepEqual(
    l.plan.blocks.map((b) => b.min),
    [5, 11, 5],
  );
  assert.equal(plan.blocks[1].min, 10);
  assert.doesNotThrow(() => readPlan(l.plan));
});
test("clock", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(-61_000), "1:01");
  assert.equal(clock(75 * min), "75:00");
});
