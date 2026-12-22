import test from "node:test";
import assert from "node:assert/strict";
import { fresh, type Piece } from "../src/data.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { playback, possession } from "../src/spatial.ts";
import { choreography } from "../src/motion.ts";
import { pack, unpack } from "../src/share.ts";

const drill = fieldwork.find((d) => d.id === "fieldwork-switch")!;
test("loft leaves on cue and lands at the receiver, with the same contacts after seeking", () => {
  const play = choreography(drill);
  const ball = (step: number) =>
    play.at(step / 5).find((p) => p.type === "ball")!;
  assert.equal(ball(2).altitude, undefined);
  assert.ok(Math.abs(ball(2.55).altitude! - (9.81 * 0.99 ** 2) / 8) < 1e-6);
  assert.equal(ball(3).altitude, undefined);
  assert.ok(Math.abs(play.pose("bluea3", 2.1 / 5)!.kick) < 1e-6);
  const receive = play.pose("bluea4", 3 / 5)!;
  assert.ok(Math.abs(receive.receive) < 1e-6);
  assert.ok(Math.abs(play.pose("bluea4", 4.3 / 5)!.kick) < 1e-6);
  assert.deepEqual(play.pose("bluea4", 3 / 5), receive);
});
test("possession follows a delayed curved run, an explicit pass overrides it", () => {
  const a: Piece = { type: "blue", id: "1", x: 30, y: 70 };
  const b: Piece = { type: "ball", id: "2", x: 35, y: 70 };
  const runner: Piece = {
    ...a,
    x: 140,
    motion: { action: "run", start: 25, end: 75, curve: 28 },
  };
  const end: Piece = { ...b, x: 145 };
  const d = {
    ...drill,
    frames: [
      [a, b],
      [runner, end],
    ],
  };
  const play = playback(d);
  assert.ok(possession(d, 0, b)?.linked);
  assert.equal(play.at(0.1)[1].x, 35);
  assert.equal(play.at(0.5)[1].y > 95, true);
  assert.deepEqual(play.at(1), d.frames[1]);
  end.motion = { action: "pass", start: 0, end: 100, curve: 0 };
  assert.equal(playback(d).at(0.5)[1].y, 70);
  assert.equal(possession(d, 0, b)?.linked, false);
});
test("shared drill preserves the loft and fallback with no nearby players is free movement", () => {
  const p = fresh().draft;
  p.blocks = [{ min: 12, note: "", exercise: drill }];
  const copy = unpack(JSON.parse(JSON.stringify(pack(p, []))), []).blocks[0]
    .exercise!;
  assert.ok(
    playback(copy)
      .at(0.51)
      .some((p) => p.altitude! > 1),
  );
  const ball: Piece = { type: "ball", id: "b", x: 10, y: 50 };
  const d = { ...drill, frames: [[ball], [{ ...ball, x: 100 }]] };
  assert.equal(possession(d, 0, ball)?.linked, false);
  assert.ok(playback(d).at(0.5)[0].x > 55);
});
test("a player who has run away before a delayed shot does not kick", () => {
  const p: Piece = { type: "blue", id: "1", x: 40, y: 65 };
  const b: Piece = { type: "ball", id: "2", x: 45, y: 65 };
  const d = {
    ...drill,
    frames: [
      [p, b],
      [
        { ...p, y: 120 },
        {
          ...b,
          x: 240,
          motion: { action: "shot" as const, start: 60, end: 100, curve: 0 },
        },
      ],
    ],
  };
  const m = choreography(d);
  assert.equal(m.pose("blue1", 0.6)?.kick, Infinity);
});
