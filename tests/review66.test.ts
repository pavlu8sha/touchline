import { test } from "node:test";
import assert from "node:assert/strict";
import { review66 } from "../src/review66.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { methods, proposeDay } from "../src/cycle.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { readDrill, readPlan, empty, shortage, drillEquipment } from "../src/data.ts";
import { options, compose } from "../src/compose.ts";
import { better } from "../src/teams.ts";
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

const quiet = review66.find(d => d.id === "pilot66-roll")!;
const shot = library.find(d => d.id === "target")!;
const limited = { balls: 2, cones: 4, bibs: 2, goals: 0 };
test("Roll recommendation never promises a drill exceeding explicitly known stock", () => {
  const p = {...empty(), age:7, players:4, stock:limited, blocks:[{exercise:shot,min:shot.min,note:""}]};
  const before=JSON.stringify(p);
  assert.deepEqual(better(shot, p, [quiet]), []);
  assert.deepEqual(better(shot, {...p,stock:undefined}, [quiet]).map(d=>d.id), [quiet.id]);
  assert.deepEqual(drillEquipment(quiet,p).lack, [
    {item:"balls",need:4,have:2},{item:"cones",need:16,have:4},{item:"goals",need:4,have:0}
  ]);
  const partial=drillEquipment(quiet,{...p,stock:{balls:4,cones:16}});
  assert.deepEqual(partial.lack,[]); assert.deepEqual(partial.unknown,["goals"]);
  assert.deepEqual(better(shot,{...p,stock:{balls:4,cones:16}},[quiet]).map(d=>d.id),[quiet.id]);
  assert.equal(JSON.stringify(p),before);
});
test("two parallel 5-player grids use twice the per-grid inventory; #68 plan keeps team ID", () => {
  const diamond=review66.find(d => d.name.startsWith("Сдвиг ромба|"))!;
  const stock={balls:2,cones:8,bibs:2,goals:0};
  assert.equal(diamond.size,5);
  const result=drillEquipment(diamond,{players:10,stock});
  assert.equal(result.need.cones,8);assert.deepEqual(result.lack,[]);
  assert.deepEqual(drillEquipment(diamond,{players:10,stock:{...stock,cones:4}}).lack,[{item:"cones",need:8,have:4}]);
  // Distinct synthetic role candidates only for this generator test.
  const drills=[{...diamond,id:"test-main",topic:1},{...diamond,id:"test-warm",topic:2},{...diamond,id:"test-game",topic:5}] as typeof review66;
  const w={age:10,players:10,time:20,topic:1,goal:"Fixture",team:"U10",teamId:"stable-u10",date:"2027-01-07",dates:["2027-01-09"],load:"medium" as const,stock};
  const plan=proposeDay(w,drills,[],s=>s.split("|")[0],topics)!;
  assert.ok(plan);assert.equal(plan.teamId,w.teamId);assert.equal(compose(w,drills,[],s=>s,topics,()=>0).plan.teamId,w.teamId);assert.deepEqual(shortage(plan),[]);
  assert.equal(proposeDay({...w,stock:{...stock,cones:4}},drills,[],s=>s,topics),undefined);
});
