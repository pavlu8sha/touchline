import test from "node:test";
import assert from "node:assert/strict";
import { fieldwork } from "../src/fieldwork.ts";
import { fresh, readDrill, type Piece } from "../src/data.ts";
import { trajectory, playback } from "../src/spatial.ts";
import { mirror } from "../src/board.ts";
import { pack, unpack } from "../src/share.ts";
const a: Piece = { id: "a", type: "blue", x: 20, y: 50 };
const b: Piece = {
  ...a,
  x: 120,
  motion: { start: 25, end: 75, curve: 15, action: "run" },
};
test("independent movement holds endpoints and mirrors the entire path", () => {
  assert.deepEqual(trajectory(a, b, 0.2), { x: 20, y: 50 });
  assert.deepEqual(trajectory(a, b, 0.5), { x: 70, y: 65 });
  assert.deepEqual(trajectory(a, b, 0.9), { x: 120, y: 50 });
  const [x, y] = mirror([a, b], true);
  assert.deepEqual(trajectory(x, y, 0.5), { x: 230, y: 65 });
  const play = playback({ ...fieldwork[0], frames: [[a], [b]] });
  assert.equal(play.at(0.5)[0].y, 65);
});
test("shots and passes follow separate timing curves without moving endpoints", () => {
  const ball: Piece = { ...a, type: "ball" };
  const sample = (action: "pass" | "shot", u: number) =>
    trajectory(
      ball,
      { ...b, type: "ball", motion: { ...b.motion!, action } },
      u,
    );
  assert.ok(sample("pass", 0.5).x > sample("shot", 0.5).x);
  assert.deepEqual(sample("shot", 1), sample("pass", 1));
});
test("motion survives a shared plan and invalid intervals fail validation", () => {
  const plan = fresh().draft;
  const d = { ...fieldwork[0], frames: [[a], [b]] };
  plan.blocks = [{ exercise: d, min: 8, note: "" }];
  const copy = unpack(JSON.parse(JSON.stringify(pack(plan, []))), []);
  assert.deepEqual(copy.blocks[0].exercise?.frames[1][0].motion, b.motion);
  assert.throws(() =>
    readDrill({
      ...d,
      frames: [[a], [{ ...b, motion: { ...b.motion, end: 10 } }]],
    }),
  );
});
