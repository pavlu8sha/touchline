import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Vector3 } from "three";
import { stride, captureAt } from "../src/stride.ts";
import { rondo } from "../src/rondo.ts";
import { choreography, ground } from "../src/motion.ts";
import assert from "node:assert/strict";
import test from "node:test";

test("planted toe and heel stay still in world space throughout each stance", async () => {
  const gltf = await new GLTFLoader().parseAsync(
    Uint8Array.from(
      readFileSync(new URL("../src/athlete.glb", import.meta.url)),
    ).buffer,
    "",
  );
  const moves = choreography(rondo),
    { x, z } = ground(rondo);
  let passes = 0,
    receptions = 0,
    worst = 0,
    count = 0;
  for (const key of moves.players) {
    const red = key === "red3",
      rate = red ? 3.5 : 2.5;
    const sample = (t: number) => moves.pose(key, t / moves.seconds)!;
    const ball = (t: number) => {
      const b = moves.at(t / moves.seconds).find((p) => p.type === "ball")!;
      return { x: x(b.x), z: z(b.y) };
    };
    const pose = stride(gltf.scene, red, moves.seconds, sample, ball);
    if (!red)
      for (const release of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
        const kick = sample(release).kick === 0;
        if (kick) passes++;
        else if (sample(release).receive === 0) receptions++;
        else continue;
        const sole = (at: number, side: string) => {
          pose(at);
          const ankle = gltf.scene.getObjectByName("Ankle" + side)!;
          return [-0.065, 0.18].map((d) =>
            ankle.localToWorld(new Vector3(0, -0.06, d)),
          );
        };
        const drift = ["L", "R"].map((side) => {
          const fixed = sole(release, side);
          return Math.max(
            ...Array.from({ length: 25 }, (_, i) =>
              Math.max(
                ...sole(release + (i - 12) / 100, side).map((v, k) =>
                  v.distanceTo(fixed[k]),
                ),
              ),
            ),
          );
        });
        assert.ok(Math.min(...drift) < 0.001, JSON.stringify(drift));
        assert.ok(
          Math.max(...drift) > (kick ? 0.12 : 0.025),
          JSON.stringify(drift),
        );
      }
    for (const side of [1, -1]) {
      const foot = gltf.scene.getObjectByName(
        side === 1 ? "AnkleL" : "AnkleR",
      )!;
      for (let i = 0; i < 6 * rate; i++) {
        if ((i % 2 === 0) !== (side === 1)) continue;
        let first: Vector3[] | undefined;
        for (let j = 0; j <= 20; j++) {
          const t = (i + (0.78 * j) / 20) / rate;
          const p = sample(t);
          if (!red && Math.min(Math.abs(p.receive), Math.abs(p.kick)) < 0.27) {
            first = undefined;
            continue;
          }
          pose(t);
          const points = [-0.065, 0.18].map((d) =>
            foot.localToWorld(new Vector3(0, -0.06, d)),
          );
          if (!first) first = points;
          else {
            count++;
            worst = Math.max(
              worst,
              ...points.map((v, k) => v.distanceTo(first![k])),
            );
          }
        }
      }
    }
  }
  assert.equal(passes, 5);
  assert.equal(receptions, 5);
  assert.ok(count > 400);
  assert.ok(worst < 0.001);
});

test("capture interpolation preserves the contact and distinct source swings", () => {
  const a = captureAt(0, 0),
    b = captureAt(1, 0);
  assert.deepEqual(a.slice(9), [0, 0, 0]);
  assert.notDeepEqual(a, b);
  const early = captureAt(0, -0.025);
  captureAt(0, -0.0125).forEach((v, i) =>
    assert.ok(Math.abs(v - (a[i] + early[i]) / 2) < 1e-6),
  );
  for (const clip of [0, 1]) {
    assert.ok(captureAt(clip, -0.125)[11] < 0);
    assert.ok(captureAt(clip, 0.125)[11] > 0);
  }
});

import { footwork, sampleGait } from "../src/footwork.ts";
test("running loops, cuts mirror and braking blends out after control", () => {
  assert.deepEqual(sampleGait("run", 0), sampleGait("run", 1));
  const cut = sampleGait("turn", 0.5),
    opposite = sampleGait("turn", 0.5, true);
  assert.equal(opposite[1], -cut[1]);
  assert.equal(opposite[7], cut[11]);
  const base = footwork(0.33, 0.8, 0, 0, Infinity);
  assert.deepEqual(base, footwork(0.33, 0.8, 0, 0, 0.25));
  assert.notDeepEqual(base, footwork(0.33, 0.8, 0, 0, 0));
  assert.notDeepEqual(base, footwork(0.33, 0.8, 0, 0.8, Infinity));
  assert.notDeepEqual(base, footwork(0.33, 0.8, 1, 0, Infinity));
  assert.deepEqual(base, footwork(0.33, 0.8, 0, 0, Infinity));
});
