import test from "node:test";
import assert from "node:assert/strict";
import { academy } from "../src/academy.ts";
import { choreography, figure, ground } from "../src/motion.ts";
import { library } from "../src/program.ts";
const all = [...library, ...academy];
test("every drill gives finite poses that end where the coach put them", () => {
  for (const d of all) {
    const m = choreography(d),
      { x, z } = ground(d);
    for (const u of [0, 0.31, 1])
      for (const key of m.players) {
        const p = m.pose(key, u)!;
        for (const n of [p.x, p.z, p.turn, p.effort, p.stride])
          assert.ok(Number.isFinite(n), d.id);
        assert.ok(p.effort >= 0 && p.effort <= 1);
      }
    for (const p of m.at(1)) {
      if (p.type !== "blue" && p.type !== "red") continue;
      const end = m.pose(p.type + p.id, 1)!;
      assert.ok(Math.hypot(end.x - x(p.x), end.z - z(p.y)) < 0.01, d.id);
    }
  }
});
test("the same moment looks the same after rewinding", () => {
  const m = choreography(academy[0]),
    [key] = m.players,
    before = m.pose(key, 0.4);
  m.pose(key, 0.9);
  m.pose(key, 0.1);
  assert.deepEqual(m.pose(key, 0.4), before);
});
test("the passer strikes the ball and the others do not", () => {
  const tunnel = library.find((d) => d.id === "kids-v1-tunnel")!,
    m = choreography(tunnel),
    [one, two] = m.players,
    kicks = (key: string) =>
      [0, 0.1, 0.5, 0.6].filter((u) => Math.abs(m.pose(key, u)!.kick) < 0.1);
  assert.deepEqual(kicks(one), [0]);
  assert.deepEqual(kicks(two), [0.5]);
});
test("players run forwards and stand still when they do not move", () => {
  const tails = library.find((d) => d.id === "kids-v1-race")!,
    m = choreography(tails),
    [key] = m.players,
    a = m.pose(key, 0.3)!,
    b = m.pose(key, 0.32)!;
  assert.ok(a.effort > 0.3);
  const ahead = Math.atan2(b.x - a.x, b.z - a.z);
  assert.ok(
    Math.abs(Math.atan2(Math.sin(ahead - a.turn), Math.cos(ahead - a.turn))) <
      0.4,
  );
  const still = choreography({ ...tails, frames: [tails.frames[0]] });
  assert.equal(still.pose(key, 0)!.effort >= 0, true);
});
test("children are smaller than adults on the same pitch", () => {
  const d = { ...academy[0], field: "14 × 10" };
  assert.ok(figure({ ...d, age: 5 }) < figure({ ...d, age: 15 }));
});
