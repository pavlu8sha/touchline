import test from "node:test";
import assert from "node:assert/strict";
import { compose, options, swap } from "../src/compose.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { kids } from "../src/kids.ts";
import {
  alternatives,
  empty,
  inventory,
  readPlan,
  suits,
  total,
} from "../src/data.ts";
const list = [...library, ...academy, ...fieldwork];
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
test("games for U5–U7 are valid, bilingual and cover every theme", () => {
  assert.equal(new Set(kids.map((d) => d.id)).size, kids.length);
  for (const d of kids) {
    readPlan({ ...empty(), blocks: [{ min: 5, note: "", exercise: d }] });
    assert.ok(d.age >= 5 && d.age <= 7 && d.min <= 10, d.id);
    for (const s of [d.name, d.goal, d.rules, d.cue, d.easy, d.hard]) {
      assert.equal(s.split("|").length, 2, s);
      assert.doesNotMatch(s.split("|")[1], /[а-яё]/i);
    }
    const drawn = d.frames[0].filter((o) => /blue|red/.test(o.type)).length;
    assert.ok(drawn >= d.size, d.id);
  }
  for (const topic of [1, 2, 3, 4, 5])
    assert.ok(kids.filter((d) => d.topic === topic).length >= 4);
});
test("small children get a full session of drills on the chosen theme", () => {
  for (const age of [5, 6, 7])
    for (const time of [30, 45, 60])
      for (const players of [6, 8, 12])
        for (let topic = 1; topic <= 5; topic++) {
          const w = { age, players, time, topic, team: "" };
          const { plan } = compose(w, list, [], t, names);
          const at = JSON.stringify(w);
          const work = plan.blocks.filter((b) => b.exercise);
          assert.ok(work.length >= (time < 40 ? 3 : 4), at);
          assert.ok(
            work.some((b) => b.exercise!.topic === topic),
            at,
          );
          if (time <= 60)
            assert.ok(
              work.every((b) => b.min <= 16),
              at,
            );
          assert.ok(inventory(plan).goals <= players, at);
        }
});
test("games for small children are not offered to older groups", () => {
  assert.ok(kids.every((d) => suits(d, 8) && !suits(d, 9)));
  const w = { age: 12, players: 12, time: 60, topic: 2, team: "" };
  const { plan } = compose(w, list, [], t, names);
  assert.ok(!plan.blocks.some((b) => b.exercise?.id.startsWith("kids-")));
  assert.ok(
    !alternatives(list[1], plan, list, 99).some((d) => kids.includes(d)),
  );
});
