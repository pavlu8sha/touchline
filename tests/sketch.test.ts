import test from "node:test";
import assert from "node:assert/strict";
import {
  arrow,
  point,
  radius,
  reached,
  shift,
  type Shape,
} from "../src/sketch.ts";
import { digest, review } from "../src/review.ts";
import { fresh, validate } from "../src/data.ts";
const ring: Shape = { id: "s1", kind: "ring", color: 0, points: [[0.5, 0.5]] };
const base = {
  id: "r1",
  title: "U12",
  team: "",
  date: "",
  summary: "",
};
test("points stay inside the frame", () => {
  assert.deepEqual(point(-0.2, 1.7), [0, 1]);
  assert.deepEqual(point(0.123456, 0.5), [0.1235, 0.5]);
});
test("moving a shape stops at the edge and keeps its form", () => {
  const pass: Shape = {
    id: "s2",
    kind: "pass",
    color: 1,
    points: [
      [0.2, 0.2],
      [0.6, 0.4],
    ],
  };
  assert.deepEqual(shift(pass, 0.9, -0.9).points, [
    [0.6, 0],
    [1, 0.2],
  ]);
});
test("a tap gives a default size and a drag sets it", () => {
  assert.equal(radius(ring, 562), 42);
  assert.equal(radius({ ...ring, kind: "spot" }, 562), 70);
  const wide: Shape = {
    ...ring,
    points: [
      [0.5, 0.5],
      [0.6, 0.5],
    ],
  };
  assert.equal(Math.round(radius(wide, 562)), 100);
});
test("the arrow head ends exactly at the target", () => {
  const a = arrow([0, 0.5], [1, 0.5], 500);
  assert.match(a.head, /^M1000\.0 250\.0L976\.0 262\.0L976\.0 238\.0Z$/);
  assert.match(a.line, /^M0\.0 250\.0L983\.2 250\.0$/);
});
test("playback stops on a drawing once and ignores jumps", () => {
  const marks = [
    { id: "b", at: 12, draw: [ring] },
    { id: "a", at: 11.9, draw: [ring] },
    { id: "c", at: 11.95 },
  ];
  assert.equal(reached(marks, 11.8, 12.05)?.id, "a");
  assert.equal(reached(marks, 11.9, 12.05)?.id, "b");
  assert.equal(reached(marks, 12, 12.1), undefined);
  assert.equal(reached(marks, 2, 14), undefined);
  assert.equal(reached(marks, 13, 11), undefined);
});
test("drawings survive a backup, broken ones are refused", () => {
  const r = review.parse({
    ...base,
    source: { kind: "file", name: "match.mp4", size: 10 },
    marks: [{ id: "m", at: 12, tag: 1, note: "Late", draw: [ring] }],
  });
  const data = { ...fresh(), reviews: [r] };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
  for (const bad of [
    { ...ring, points: [] },
    { ...ring, points: [[2, 0]] },
    { ...ring, color: 9 },
    { ...ring, kind: "script" },
  ])
    assert.throws(() =>
      review.parse({ ...r, marks: [{ ...r.marks[0], draw: [bad] }] }),
    );
});
test("a still frame has no time in the text for the plan", () => {
  const r = review.parse({
    ...base,
    source: { kind: "file", name: "frame.png", size: 10, image: true },
    marks: [{ id: "m", at: 0, tag: 1, note: "Gap", draw: [ring] }],
  });
  assert.equal(
    digest(r, (s) => s.split("|")[1]),
    "Mistake · Gap",
  );
});
