import test from "node:test";
import assert from "node:assert/strict";
import { compose, options, swap } from "../src/compose.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { readPlan, total } from "../src/data.ts";
const list = [...library, ...academy];
const t = (s: string) => s.split("|")[0];
const names = ["", "Пас", "Дриблинг", "Завершение", "Оборона", "Игра"];
const family = (id: string) =>
  id.startsWith("academy-v1-") ? id.slice(0, -2) : id;
test("every age, squad, time and theme gives a valid plan", () => {
  for (let age = 5; age <= 19; age += 2)
    for (const players of [2, 7, 12, 18, 40])
      for (const time of [20, 45, 60, 120])
        for (let topic = 1; topic <= 5; topic++) {
          const w = { age, players, time, topic, team: "" };
          const { plan } = compose(w, list, [], t, names);
          readPlan(plan);
          assert.equal(total(plan), time);
          const ds = plan.blocks.flatMap((b) => b.exercise ?? []);
          assert.ok(ds.length >= 2, JSON.stringify(w));
          assert.ok(ds.every((d) => d.age <= age));
          assert.equal(new Set(ds.map((d) => family(d.id))).size, ds.length);
          if (age >= 9) assert.equal(plan.blocks[1].exercise!.topic, topic);
        }
});
test("swap changes one block and never repeats a drill", () => {
  const w = { age: 12, players: 12, time: 60, topic: 1, team: "" };
  let d = compose(w, list, [], t, names, () => 0);
  const seen = new Set<string>();
  for (let n = 0; n < 6; n++) {
    const next = swap(d, 1, w, list, []);
    assert.notEqual(
      next.plan.blocks[1].exercise!.id,
      d.plan.blocks[1].exercise!.id,
    );
    assert.deepEqual(next.plan.blocks[0], d.plan.blocks[0]);
    seen.add(next.plan.blocks[1].exercise!.id);
    d = next;
  }
  assert.ok(seen.size >= 4);
  assert.deepEqual(swap(d, 2, w, list, []), d);
});
test("recently used drills move down for that team", () => {
  const w = { age: 12, players: 12, time: 60, topic: 4, team: "U12" };
  const [best] = options("main", w, list, []);
  const { plan } = compose(w, list, [], t, names);
  const log = [
    {
      ...plan,
      date: "2026-03-01",
      blocks: [{ min: 5, note: "", exercise: best }],
    },
  ];
  assert.notEqual(options("main", w, list, log)[0].id, best.id);
  assert.equal(options("main", { ...w, team: "U9" }, list, log)[0].id, best.id);
});
