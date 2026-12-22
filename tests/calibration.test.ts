import test from "node:test";
import assert from "node:assert/strict";
import {
  distance,
  emptyPitch,
  fit,
  place,
  ready,
  spots,
  toBoard,
  toDrill,
  type Fit,
  type Pitch,
} from "../src/calibration.ts";
import { fresh, readDrill, validate } from "../src/data.ts";
import { review } from "../src/review.ts";
import type { Point, Shape } from "../src/sketch.ts";

/** A camera in the stand: near side of the pitch at the bottom of the frame. */
const see = (x: number, y: number): Point => {
  const depth = 40 + (68 - y);
  return [0.5 + ((x - 52.5) * 0.4) / depth, 0.1 + 26 / depth];
};
const spot = (label: string) => spots.findIndex((s) => s[0].includes(label));
const pin = (label: string) => {
  const i = spot(label);
  assert.ok(i >= 0, label);
  return { spot: i, at: see(spots[i][1], spots[i][2]) };
};
const labels = [
  "Угол штрафной вверху, левая",
  "Угол штрафной внизу, левая",
  "Средняя линия вверху",
  "Средняя линия внизу",
];
const pitch: Pitch = { ...emptyPitch(), points: labels.map(pin) };
const good = (p: Pitch) => {
  const f = fit(p);
  assert.ok(ready(f), String(f));
  return f as Fit;
};
test("four points restore any place on the pitch", () => {
  const f = good(pitch);
  assert.ok(f.error < 0.01, String(f.error));
  for (const [x, y] of [
    [30, 20],
    [52.5, 34],
    [80, 60],
    [5, 5],
  ]) {
    const [u, v] = f.map(see(x, y))!;
    assert.ok(Math.hypot(u - x, v - y) < 0.05, `${u} ${v}`);
  }
  assert.ok(Math.abs(distance(f, see(30, 20), see(30, 32))! - 12) < 0.05);
});
test("smaller pitches scale the distances", () => {
  const f = good({ ...pitch, length: 52.5, width: 34 });
  assert.ok(Math.abs(distance(f, see(30, 20), see(30, 32))! - 6) < 0.05);
});
test("impossible points are named, not guessed", () => {
  assert.equal(fit({ ...pitch, points: pitch.points.slice(1) }), "few");
  assert.equal(
    fit({
      ...pitch,
      points: [
        "Средняя линия вверху",
        "Средняя линия внизу",
        "Центр поля",
        "Угол штрафной вверху, левая",
      ].map(pin),
    }),
    "line",
  );
  /* Left and right confused: the pitch would be seen from below. */
  const mirrored = pitch.points.map((q) => ({
    ...q,
    at: [1 - q.at[0], q.at[1]] as Point,
  }));
  assert.equal(fit({ ...pitch, points: mirrored }), "mixed");
  /* One point far off is reported in metres once there are spare points. */
  const five = [...pitch.points, pin("Точка пенальти, левая")];
  five[4] = { ...five[4], at: [five[4].at[0] + 0.06, five[4].at[1]] };
  const f = good({ ...pitch, points: five });
  assert.ok(f.error > 3, String(f.error));
});
test("nothing is placed above the horizon or far outside", () => {
  const f = good(pitch);
  assert.equal(f.map([0.5, 0.02]), undefined);
  assert.equal(place(pitch, [130, 30]), undefined);
  assert.deepEqual(place(pitch, [52.5, 34]), { x: 150, y: 75 });
  assert.deepEqual(place(pitch, [16.5, 13.84]), { x: 48, y: 37 });
});
test("a drawing becomes a valid drill with teams by colour", () => {
  const f = good(pitch);
  const shape = (
    kind: Shape["kind"],
    color: number,
    ...points: Point[]
  ): Shape => ({ id: crypto.randomUUID(), kind, color, points });
  const { pieces, lost } = toBoard(
    [
      shape("ring", 0, see(20, 34), see(24, 34)),
      shape("spot", 1, see(52.5, 34)),
      shape("ring", 2, see(60, 30)),
      shape("pass", 0, see(20, 34), see(52.5, 34)),
      shape("zone", 0, see(60, 40), see(70, 40), see(70, 55)),
      shape("link", 2, see(60, 30), see(70, 30)),
      { ...shape("text", 0, see(50, 10)), text: "x" },
      shape("ring", 0, [0.5, 0.01]),
    ],
    pitch,
    f,
  );
  assert.deepEqual(
    pieces.map((p) => p.type),
    ["blue", "blue", "red", "pass", "zone"],
  );
  assert.equal(lost, 1);
  assert.deepEqual([pieces[1].x, pieces[1].y], [150, 75]);
  assert.deepEqual([pieces[3].x2, pieces[3].y2], [150, 75]);
  const d = toDrill(pieces, pitch, "U12 · 1:20", "Late press");
  assert.deepEqual(readDrill(JSON.parse(JSON.stringify(d))), d);
  assert.deepEqual([d.size, d.bibs, d.field], [3, 1, "105 × 68"]);
});
test("matched points survive a backup and older reviews still open", () => {
  const r = {
    id: "r1",
    title: "U12",
    team: "",
    date: "",
    summary: "",
    source: { kind: "file", name: "a.png", size: 1, image: true },
    marks: [
      { id: "a", at: 0, tag: 0, note: "", pitch },
      { id: "b", at: 0, tag: 0, note: "" },
    ],
  };
  const data = { ...fresh(), reviews: [review.parse(r)] };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
});
