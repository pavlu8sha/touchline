import { test } from "node:test";
import assert from "node:assert/strict";
import { review66 } from "../src/review66.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { methods } from "../src/cycle.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { readDrill, readPlan, empty, shortage } from "../src/data.ts";
import { options, compose } from "../src/compose.ts";
import { topics } from "../studio/catalog.js";

test("review batch has distinct bilingual cards and consistent stations", () => {
  const all = [...library, ...academy, ...methods, ...fieldwork, ...review66];
  assert.equal(new Set(all.map((d) => d.id)).size, all.length);
  assert.equal(review66.length, 20);
  for (let topic = 1; topic <= 5; topic++)
    assert.equal(review66.filter((d) => d.topic === topic).length, 4);
  for (const raw of review66) {
    const d = readDrill(raw);
    for (const s of [d.name, d.rules, d.goal, d.easy, d.hard, d.cue])
      assert.equal(s.split("|").filter((x) => x.trim()).length, 2);
    const frame = d.frames[0];
    assert.equal(new Set(frame.map((p) => p.id)).size, frame.length);
    assert.equal(
      frame.filter((p) => ["blue", "red"].includes(p.type)).length,
      d.size,
    );
    assert.equal(frame.filter((p) => p.type === "red").length, d.bibs);
    for (const k of ["ball", "cone", "goal"] as const)
      assert.equal(
        frame.filter((p) => p.type === k).length,
        d[(k + "s") as "balls" | "goals" | "cones"],
      );
  }
});

test("selection respects age, squad, stock and history without changing old plans", () => {
  const old = {
    ...empty(),
    date: "2026-10-05",
    team: "T",
    blocks: [{ exercise: academy[0], min: 8, phase: "", note: "" }],
  };
  const before = JSON.stringify(old);
  for (let age = 5; age <= 13; age++) {
    for (const players of [2, 7, 12])
      for (let topic = 1; topic <= 5; topic++) {
        const w = {
          age,
          players,
          topic,
          time: 50,
          team: "T",
          stock: { balls: 6, goals: 0, bibs: 5, cones: 12 },
        };
        const { plan } = compose(
          w,
          [...review66, ...library],
          [old],
          (s) => s,
          topics,
          () => 0,
        );
        readPlan(plan);
        assert.deepEqual(shortage(plan), []);
        for (const b of plan.blocks)
          if (b.exercise) {
            assert.ok(b.exercise.age <= age && b.exercise.size <= players);
            if (age < 7) assert.ok(!b.exercise.id.startsWith("pilot66-"));
          }
      }
  }
  assert.equal(JSON.stringify(old), before);
  const wish = { age: 13, players: 12, topic: 1, time: 60, team: "T" };
  const first = options("main", wish, review66, [])[0];
  const recent = { ...old, blocks: [{ ...old.blocks[0], exercise: first }] };
  assert.notEqual(options("main", wish, review66, [recent])[0].id, first.id);
});
