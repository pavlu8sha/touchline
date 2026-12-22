import assert from "node:assert/strict";
import test from "node:test";
import {
  formation,
  formats,
  playTeam,
  defaults,
  invalid,
  attacks,
  defences,
  type Tactics,
} from "../src/teamEngine.ts";
import { fresh, readDrill, type Piece } from "../src/data.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { pack, unpack } from "../src/share.ts";
const field = "24 × 18";
test("243 tactical combinations keep identities, one ball, static equipment and bounded coordinates", () => {
  const choices = Object.keys(attacks).flatMap((attack) =>
    Object.keys(defences).map(
      (defence) => ({ attack, defence }) as Tactics["blue"],
    ),
  );
  for (const [blue, red] of formats) {
    const start = formation(blue, red);
    const original = structuredClone(start);
    for (const a of choices)
      for (const b of choices) {
        const { frames, events } = playTeam(start, field, {
          blue: a,
          red: b,
          seconds: 14,
        });
        assert.deepEqual(frames[0], original);
        assert.ok(frames.length <= 29 && frames.length > 1);
        for (const frame of frames) {
          assert.deepEqual(
            frame.map((p) => p.id),
            start.map((p) => p.id),
          );
          assert.deepEqual(frame.slice(-2), start.slice(-2));
          assert.ok(
            frame.every(
              (p) => p.x >= 0 && p.x <= 300 && p.y >= 0 && p.y <= 150,
            ),
          );
          assert.equal(frame.filter((p) => p.type === "ball").length, 1);
        }
        assert.ok(
          events.every(
            (e) =>
              e.tick < frames.length &&
              e.number > 0 &&
              e.number <= (e.side === "blue" ? blue : red),
          ),
        );
      }
    assert.deepEqual(start, original);
  }
});
test("same start replays deterministically and pressing changes the 3v2 outcome", () => {
  const f = formation(3, 2);
  const a = playTeam(f, field, defaults);
  assert.deepEqual(a, playTeam(f, field, defaults));
  assert.ok(a.events.some((e) => e.kind === "cut" && e.side === "red"));
  assert.ok(a.events.some((e) => e.kind === "goal" && e.side === "red"));
  const b = playTeam(f, field, {
    ...defaults,
    red: { ...defaults.red, defence: "press" },
  });
  assert.notDeepEqual(a.events, b.events);
  assert.notDeepEqual(a.frames, b.frames);
});
test("custom drill can attack an end line, picks up loose ball and rejects ambiguity", () => {
  const f: Piece[] = [
    { type: "blue", x: 240, y: 75, id: "l" },
    { type: "red", x: 13, y: 75, id: "r" },
    { type: "ball", x: 264, y: 75, id: "m" },
    { type: "cone", x: 30, y: 30, id: "c" },
  ];
  const run = playTeam(f, field, defaults);
  assert.ok(run.events.some((e) => e.kind === "touch"));
  assert.equal(run.events.at(-1)?.kind, "line");
  assert.deepEqual(run.frames.at(-1)?.at(-1), f.at(-1));
  assert.ok(invalid(f.slice(1)));
  assert.throws(() =>
    playTeam([...f, { ...f[2], id: "extra" }], field, defaults),
  );
  assert.throws(() =>
    playTeam(
      f.filter((p) => p.type !== "ball"),
      field,
      defaults,
    ),
  );
});
test("tactics and editable runs survive shared links and old drills still load", () => {
  const plan = fresh().draft;
  const { frames } = playTeam(formation(4, 4), field, defaults);
  const d = readDrill({
    ...fieldwork[0],
    frames,
    tactics: defaults,
    field,
    tempo: 0.5,
    size: 8,
  });
  plan.blocks = [{ min: 8, note: "", exercise: d }];
  const restored = unpack(JSON.parse(JSON.stringify(pack(plan, []))), [])
    .blocks[0].exercise!;
  assert.deepEqual(restored.tactics, defaults);
  assert.equal(restored.frames.length, frames.length);
  assert.equal(readDrill(fieldwork[0]).tactics, undefined);
  assert.throws(() =>
    readDrill({ ...d, tactics: { ...defaults, seconds: 60 } }),
  );
});
