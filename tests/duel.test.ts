import test from "node:test";
import assert from "node:assert/strict";
import { duelDrill, simulate, initial, type Setup } from "../src/duel.ts";
import { fresh, readDrill } from "../src/data.ts";
import { playback } from "../src/spatial.ts";
import { pack, unpack } from "../src/share.ts";
const play = (patch: Partial<Setup>) => simulate({ ...initial, ...patch });
test("pressure changes the outcome before the shot, delay changes the save", () => {
  const types = (patch: Partial<Setup>) =>
    play(patch).events.map((e) => e.type);
  assert.deepEqual(types({ pressure: 4 }), ["contact", "steal"]);
  assert.ok(types({ pressure: 3 }).includes("shot"));
  assert.ok(types({}).includes("save"));
  assert.ok(types({ delay: 700 }).includes("goal"));
  assert.ok(types({ delay: 700, aim: 2.4 }).includes("wide"));
});
test("both uprights and the crossbar return the ball to the pitch", () => {
  for (const [aim, height, type] of [
    [1.8, 1, "post"],
    [-1.8, 1, "post"],
    [0, 1.8, "bar"],
  ] as const) {
    const sim = play({ aim, height, delay: 700 });
    const event = sim.events.find((e) => e.type === type)!;
    assert.ok(event);
    const ball = (t: number) =>
      sim.at(t / sim.seconds).find((p) => p.type === "ball")!;
    assert.ok(ball(event.time + 0.2).x < ball(event.time).x);
    assert.ok(
      sim.events.some((e) => e.type === "bounce" && e.time > event.time),
    );
    assert.ok(!sim.events.some((e) => e.type === "goal"));
  }
});
test("shared drills reproduce the dive, frame positions and stable role IDs", () => {
  const d = readDrill(duelDrill(initial, "test"));
  const plan = fresh().draft;
  plan.blocks = [{ exercise: d, min: 10, note: "" }];
  const restored = unpack(JSON.parse(JSON.stringify(pack(plan, []))), [])
    .blocks[0].exercise!;
  assert.deepEqual(restored.frames, d.frames);
  const sim = playback(restored);
  assert.deepEqual(sim.at(0.625), playback(d).at(0.625));
  assert.equal(sim.at(0)[2].id, "keeper");
  assert.throws(() => readDrill({ ...d, duel: { ...initial, speed: 0 } }));
});
test("every supported pressure and extreme setting produces a bounded repeatable play", () => {
  for (const pressure of [0, 1, 2, 3, 4, 5])
    for (const aim of [-2.5, 0, 2.5])
      for (const height of [0, 2.5])
        for (const speed of [9, 24]) {
          const sim = play({ pressure, aim, height, speed });
          const mid = sim.at(0.5);
          for (let j = 0; j <= 480; j += 4) {
            const frame = sim.at(j / 480);
            for (const p of frame)
              assert.ok(
                p.x >= 0 &&
                  p.x <= 300 &&
                  p.y >= 0 &&
                  p.y <= 150 &&
                  (p.altitude ?? 0) >= 0,
              );
            const [a, b] = frame;
            assert.ok(
              Math.hypot(((a.x - b.x) * 24) / 280, ((a.y - b.y) * 18) / 132) >
                0.6,
            );
          }
          assert.deepEqual(sim.at(0.5), mid);
        }
});
