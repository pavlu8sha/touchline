import test from "node:test";
import assert from "node:assert/strict";
import {
  begins,
  dropPoint,
  ends,
  follow,
  ground,
  measure,
  pointAt,
  setPoint,
  speedAt,
  toMotion,
  usable,
  type Track,
} from "../src/track.ts";
import { spots, type Pitch } from "../src/calibration.ts";
import { point } from "../src/sketch.ts";
import { interpolate, readDrill, uid } from "../src/data.ts";
import { mirror } from "../src/board.ts";
import { decodeDrill, encodeDrill } from "../src/share.ts";
import { academy } from "../src/academy.ts";

/* A camera in the stand, the same as in calibration.test.ts. */
const see = (x: number, y: number) => {
  const depth = 40 + (68 - y);
  return point(0.5 + ((x - 52.5) * 0.4) / depth, 0.1 + 26 / depth);
};
const pitch: Pitch = {
  length: 105,
  width: 68,
  points: [4, 5, 9, 10, 11, 12].map((spot) => ({
    spot,
    at: see(spots[spot][1], spots[spot][2]),
  })),
};
const run = (path: [number, number, number][], id = "k", color = 0): Track =>
  path.reduce((k, [t, x, y]) => setPoint(k, t, see(x, y)), {
    id,
    color,
    points: [],
    pitch,
  } as Track);
const steady = run(
  Array.from({ length: 13 }, (_, i) => [i / 2, 20 + 2.5 * i, 34]),
);

test("a steady run gives its real distance and speed", () => {
  const s = measure(steady, usable(pitch))!;
  assert.ok(Math.abs(s.metres - 30) < 0.4, String(s.metres));
  assert.equal(s.seconds, 6);
  assert.ok(Math.abs(s.average - 5) < 0.1 && Math.abs(s.top! - 5) < 0.2);
  assert.ok(Math.abs(speedAt(steady, usable(pitch), 3)! - 5) < 0.2);
});
test("pitch size scales the metres, no lines means no metres", () => {
  const small = { ...pitch, length: 52.5, width: 34 };
  assert.ok(Math.abs(measure(steady, usable(small))!.metres - 15) < 0.3);
  assert.equal(measure(steady, usable(undefined)), undefined);
});
test("one shaky tap does not become a sprint", () => {
  const shaky = run(
    Array.from({ length: 21 }, (_, i) => [
      i / 5,
      30 + i,
      34 + (i === 10 ? 0.6 : 0),
    ]),
  );
  assert.ok(measure(shaky, usable(pitch))!.top! < 5.5);
});
test("short paths have no top speed", () => {
  assert.equal(
    measure(
      run([
        [1, 20, 30],
        [1.5, 22, 30],
      ]),
      usable(pitch),
    )!.top,
    undefined,
  );
  assert.equal(measure(run([[1, 20, 30]]), usable(pitch)), undefined);
});
test("points stay in order, are corrected in place and can be removed", () => {
  let k = run([
    [2, 20, 30],
    [1, 10, 30],
    [3, 30, 30],
  ]);
  assert.deepEqual(
    k.points.map((p) => p[0]),
    [1, 2, 3],
  );
  k = setPoint(k, 2.02, [0.5, 0.5]);
  assert.equal(k.points.length, 3);
  assert.deepEqual(k.points[1], [2, 0.5, 0.5]);
  k = dropPoint(k, 2);
  assert.equal(pointAt(k, 2), undefined);
  assert.equal(dropPoint(k, 2).points.length, 2);
  assert.deepEqual([begins(k), ends(k)], [1, 3]);
});
test("the ring passes the points, never swings past them and hides outside", () => {
  const k: Track = {
    id: "a",
    color: 0,
    points: [
      [0, 0.1, 0.5],
      [1, 0.8, 0.5],
      [2, 0.8, 0.6],
      [3, 0.1, 0.6],
    ],
  };
  for (const [t, x, y] of k.points) {
    const at = follow(k, t)!;
    assert.ok(Math.abs(at[0] - x) < 1e-9 && Math.abs(at[1] - y) < 1e-9);
  }
  for (let t = 0; t <= 3; t += 0.01)
    assert.ok(follow(k, t)![0] <= 0.8 + 1e-9 && follow(k, t)![0] >= 0.1 - 1e-9);
  assert.equal(follow(k, 3.2), undefined);
  assert.equal(follow({ ...k, points: [] }, 0), undefined);
});
test("the frame and the pitch convert both ways", () => {
  const f = usable(pitch)!;
  for (const [x, y] of [
    [0, 0],
    [105, 68],
    [30, 50],
    [52.5, 34],
  ] as const) {
    const at = f.back([x, y])!,
      want = see(x, y);
    if (want.every((v) => v > 0 && v < 1))
      assert.ok(Math.hypot(at[0] - want[0], at[1] - want[1]) < 1e-3);
    const m = f.map(at)!;
    assert.ok(Math.hypot(m[0] - x, m[1] - y) < 1e-6);
  }
  assert.ok(ground(f).length > 4);
});
test("the movement becomes an animated drawing with everyone tracked then", () => {
  const other = run(
      [
        [2, 60, 20],
        [9, 60, 50],
      ],
      "b",
      2,
    ),
    later = run(
      [
        [20, 60, 20],
        [24, 60, 50],
      ],
      "c",
    );
  const d = readDrill(toMotion(steady, [other, steady, later], "Рывок"));
  assert.equal(d.frames.length, 7);
  assert.equal(d.tempo, 1);
  assert.deepEqual(
    d.frames[0].map((p) => [p.id, p.type]),
    [
      ["k", "blue"],
      ["b", "red"],
    ],
  );
  assert.ok(d.frames[6][0].x > d.frames[0][0].x);
  assert.equal(toMotion({ ...steady, pitch: undefined }, [], "x"), undefined);
  assert.equal(
    toMotion(
      run([
        [0, 20, 30],
        [2, 20, 30],
        [4, 140, 30],
      ]),
      [],
      "x",
    ),
    undefined,
  );
});
test("a player's view turns the short way, mirrors and travels in a link", async () => {
  const a = { id: "1", type: "blue" as const, x: 50, y: 50, look: 350 };
  const mid = interpolate([a], [{ ...a, look: 20 }], 0.5)[0].look!;
  assert.ok(Math.abs(mid - 5) < 1e-9);
  assert.ok(
    Math.abs(interpolate([{ ...a, look: 20 }], [a], 0.5)[0].look! - 5) < 1e-9,
  );
  assert.equal(mirror([{ ...a, look: 30 }], true)[0].look, 150);
  assert.equal(mirror([{ ...a, look: 30 }], false)[0].look, 330);
  const moving = {
    ...a,
    id: "2",
    look: 90,
    motion: { start: 0, end: 80, curve: 5, action: "run" as const },
  };
  const d = {
    ...structuredClone(academy[0]),
    id: uid(),
    frames: [
      [a, { ...a, id: "2", look: undefined }],
      [a, moving],
    ],
  };
  const back = await decodeDrill(
    await encodeDrill(readDrill(d), academy),
    academy,
  );
  assert.equal(back.frames[0][0].look, 350);
  assert.equal(back.frames[0][1].look, undefined);
  assert.equal(back.frames[0][0].motion, undefined);
  assert.deepEqual(
    [back.frames[1][1].look, back.frames[1][1].motion],
    [90, moving.motion],
  );
});
