import assert from "node:assert/strict";
import test from "node:test";
import { fieldwork } from "../src/fieldwork.ts";
import { readDrill } from "../src/data.ts";
import { movement, playback } from "../src/spatial.ts";
import { indexSchema } from "../src/method.ts";

test("session adaptations preserve the squad, equipment and piece identities across beats", () => {
  assert.equal(new Set(fieldwork.map((d) => d.id)).size, 16);
  for (const source of fieldwork) {
    const d = readDrill(source);
    assert.ok(d.frames.length >= 3);
    for (const s of [d.name, d.rules, d.goal, d.easy, d.hard, d.cue])
      assert.equal(s.split("|").filter(Boolean).length, 2);
    const ids = d.frames[0].map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const f of d.frames) {
      assert.deepEqual(
        f.map((p) => p.id),
        ids,
      );
      assert.equal(
        f.filter((p) => ["blue", "red"].includes(p.type)).length,
        d.size,
      );
      assert.equal(f.length, d.size + d.goals + d.cones + d.balls);
    }
    const replay = playback(d);
    assert.equal(replay.illustration, false);
    assert.ok(replay.seconds > 0);
    assert.notDeepEqual(replay.at(0), replay.at(0.5));
  }
});
test("old and linked records can coexist", () => {
  const row = {
    file: "demo",
    part: 1,
    kind: "demo",
    age: 9,
    minutes: 60,
    tags: [1],
    key: "",
    id: "a",
  };
  const records = [row, { ...row, id: "b", examples: [fieldwork[0].id] }];
  assert.deepEqual(
    indexSchema.parse({ format: "touchline.index/1", records }).records,
    records,
  );
});

test("3D stride and orientation survive backward seeking and repeat draws", () => {
  for (const d of fieldwork) {
    const play = playback(d),
      pose = movement(d, play);
    const sample = (t: number) => {
      const frame = play.at(t),
        state = pose(t, frame);
      return frame
        .filter((p) => p.type === "red" || p.type === "blue")
        .map(state);
    };
    const middle = sample(0.5);
    sample(1);
    sample(0);
    assert.deepEqual(sample(0.5), middle);
    assert.deepEqual(sample(0.5), middle);
    for (const point of middle) {
      assert.ok(Object.values(point).every(Number.isFinite));
      assert.ok(point.pace >= 0 && point.pace <= 1);
    }
    assert.ok(sample(1).some((p) => p.distance > 0));
  }
});
