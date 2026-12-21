import test from "node:test";
import assert from "node:assert/strict";
import { dimensions, playback } from "../src/spatial.ts";
import { academy } from "../src/academy.ts";
test("timed 3D uses the actual coach frames and never changes source", () => {
  const d = structuredClone(academy[0]),
    saved = structuredClone(d),
    p = playback(d);
  assert.equal(p.illustration, false);
  assert.equal(p.seconds, 5.6);
  assert.deepEqual(p.at(0.5), d.frames[2]);
  assert.deepEqual(p.at(1), d.frames.at(-1));
  assert.deepEqual(d, saved);
});
test("arrows animate a static diagram only when there is a matching actor", () => {
  const d = academy[2],
    a = playback(d);
  assert.equal(a.illustration, true);
  assert.notDeepEqual(a.at(1), d.frames[0]);
  assert.equal(playback({ ...d, frames: [[]] }).seconds, 0);
  assert.deepEqual(dimensions("22 × 16"), [22, 16]);
  assert.deepEqual(dimensions("unknown"), [30, 16]);
});
test("rolling passes slow down without altering frame endpoints", () => {
  const d = academy[0],
    play = playback(d);
  const ball = (t: number) => play.at(t).find((p) => p.type === "ball")!;
  const distance = (a: number, b: number) =>
    Math.hypot(ball(a).x - ball(b).x, ball(a).y - ball(b).y);
  assert.ok(distance(0, 0.125) > distance(0.125, 0.25));
  assert.deepEqual(
    ball(0.25),
    d.frames[1].find((p) => p.type === "ball"),
  );
});
