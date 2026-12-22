import assert from "node:assert/strict";
import test from "node:test";
import { framing } from "../src/camera.ts";
test("replay leads a pass, widens in portrait and rewinds to the same shot", () => {
  const focus = (t: number) => {
    assert.ok(t >= 0 && t <= 1);
    return { x: t * 20, z: 0 };
  };
  const view = (t: number, aspect = 1.8) =>
    framing("broadcast", t, 4, aspect, 1, focus);
  const initial = view(0.5);
  assert.ok(initial.x > 10 && initial.x < 12.1);
  assert.ok(initial.reach > framing("rail", 0.5, 4, 1.8, 1, focus).reach);
  assert.ok(view(0.5, 0.56).reach > initial.reach);
  assert.ok(view(0).arc < view(1).arc);
  assert.deepEqual(view(0.5), initial);
  assert.equal(framing("rail", 0, 0, 1, 1, () => ({ x: 1, z: 3 })).z, 3);
});
