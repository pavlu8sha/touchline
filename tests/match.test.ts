import assert from "node:assert/strict";
import test from "node:test";
import {
  match,
  shapes,
  sizeOf,
  layout,
  newMatch,
  fill,
  put,
  drop,
  reshape,
  play,
  onPitch,
  rotate,
  wrap,
  type Match,
} from "../src/match.ts";
import { fresh, validate } from "../src/data.ts";

const ids = (n: number) => Array.from({ length: n }, (_, i) => "p" + i);
const team = (n: number, age = 9) => ({
  id: "g",
  name: "U9",
  age,
  players: ids(n).map((id) => ({ id, name: "Игрок " + id })),
});
const ready = (n: number, age = 9) =>
  fill(newMatch(team(n, age), "2026-12-22"));
const all = (m: Match) =>
  [...m.spots.map((s) => s.player).filter(Boolean), ...m.bench].sort();
const sub = (minute: number, off: string, on: string) => ({
  id: minute + off + on,
  minute,
  off,
  on,
});

test("every shape fits its format and stays on the pitch", () => {
  for (const [size, list] of Object.entries(shapes))
    for (const s of list) {
      assert.equal(sizeOf(s), +size);
      const places = layout(s);
      assert.equal(places.length, +size);
      for (const p of places)
        assert.ok(p.x > 0.05 && p.x < 0.95 && p.y > 0.05 && p.y < 0.95, s);
    }
});
test("moving players never loses or doubles anyone", () => {
  let m = ready(10);
  assert.equal(m.spots.length, 7);
  assert.equal(m.bench.length, 3);
  m = put(m, "p8", 2);
  assert.equal(m.spots[2].player, "p8");
  assert.ok(m.bench.includes("p2"));
  m = put(m, "p0", 3);
  assert.equal(m.spots[0].player, "p3");
  assert.equal(put(m, "p0", 3), m);
  m = reshape(m, "1-2-1");
  assert.deepEqual(all(m), ids(10).sort());
  m = drop(m, "p0", true);
  assert.deepEqual(all(m), ids(10).sort());
  assert.equal(all(drop(m, "p0", false)).length, 9);
});
test("minutes follow the changes, including a return", () => {
  const m = { ...ready(8), subs: [sub(30, "p7", "p1"), sub(10, "p1", "p7")] };
  const { minutes, wrong } = play(m);
  assert.equal(wrong.size, 0);
  assert.equal(minutes.get("p1"), 30);
  assert.equal(minutes.get("p7"), 20);
  assert.equal(
    [...minutes.values()].reduce((a, b) => a + b),
    7 * 50,
  );
  assert.ok(onPitch(m, 15).includes("p7"));
  assert.ok(!onPitch(m, 15).includes("p1"));
});
test("changes that do not match the line-up are marked, not counted", () => {
  const m = {
    ...ready(8),
    subs: [sub(10, "p7", "p1"), sub(20, "p1", "gone"), sub(50, "p1", "p7")],
  };
  const { minutes, wrong } = play(m);
  assert.equal(wrong.size, 3);
  assert.equal(minutes.get("p1"), 50);
});
test("even time leaves the keeper and keeps a small gap", () => {
  for (const n of [8, 9, 10, 12, 14]) {
    const m = ready(n),
      { minutes, wrong } = play({ ...m, subs: rotate(m) });
    assert.equal(wrong.size, 0);
    assert.equal(minutes.get("p0"), 50);
    const field = ids(n)
      .slice(1)
      .map((id) => minutes.get(id)!);
    assert.ok(Math.max(...field) - Math.min(...field) <= 26, n + ": " + field);
  }
});
test("the library keeps matches and rejects doubles", () => {
  const m = { ...ready(8), subs: [sub(10, "p1", "p7")] };
  assert.ok(match.safeParse(m).success);
  const data = { ...fresh(), teams: [team(8)], matches: [m] };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))).matches, [m]);
  assert.throws(() => validate({ ...data, matches: [m, m] }));
  assert.equal(validate(fresh()).matches, undefined);
});
test("notes wrap and are cut to fit", () => {
  assert.deepEqual(wrap("один два три", 8, 5), ["один два", "три"]);
  assert.ok(wrap("слово ".repeat(200), 20, 4).length === 4);
  assert.ok(wrap("x".repeat(90), 20, 9).every((s) => s.length <= 20));
});
