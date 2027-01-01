import test from "node:test";
import assert from "node:assert/strict";
import {
  addWeek, sameGroup, occupied,
  matchLabel,
  nearby,
  proposeDay,
  suggestLoad,
  weekDays,
} from "../src/cycle.ts";
import { fresh, validate, completed, total, shortage } from "../src/data.ts";
import { newMatch } from "../src/match.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { topics } from "../studio/catalog.js";
const team = { id: "u", name: "U12", age: 12, players: [] };
const game = newMatch(team, "2026-01-01");
const en = (text: string) => text.split("|").at(-1)!;

test("local date labels, adjacent weeks, daylight savings, cancellation and unrelated teams", () => {
  assert.deepEqual(weekDays("2026-01-01"), [
    "2025-12-29",
    "2025-12-30",
    "2025-12-31",
    "2026-01-01",
    "2026-01-02",
    "2026-01-03",
    "2026-01-04",
  ]);
  const games = [
    game,
    newMatch(team, "2026-01-05"),
    newMatch({ ...team, id: "other" }, "2026-01-02"),
  ];
  const label = (day: string) => matchLabel(day, nearby(day, games, team.id));
  assert.equal(label("2025-12-31"), "MD−1");
  assert.equal(label("2026-01-01"), "MD");
  assert.equal(label("2026-01-02"), "MD+1 / MD−3");
  assert.equal(label("2026-01-03"), "MD+2 / MD−2");
  assert.equal(label("2026-01-13"), "—");
  assert.equal(matchLabel("2026-03-30", ["2026-03-28"]), "MD+2");
  assert.deepEqual(nearby("2026-01-02", [{ ...game, date: "" }], team.id), []);
  assert.equal(
    suggestLoad("2026-01-02", ["2026-01-01", "2026-01-05"], 12),
    "low",
  );
  assert.equal(suggestLoad("2025-12-29", ["2026-01-01"], 12), "high");
  assert.equal(suggestLoad("2025-12-29", [], 12), "medium");
});
test("preview respects stock, minutes, overrides and history, no duplicates after reschedule", () => {
  const data = validate(fresh());
  const wish = {
    team: team.name,
    age: team.age,
    players: 12,
    time: 50,
    goal: "Receive side-on",
    topic: 1,
    stock: { goals: 0 },
    date: "2025-12-31",
    load: "medium" as const,
    dates: [game.date],
  };
  const list = [...library, ...academy];
  const p = proposeDay(wish, list, data.log, en, topics)!;
  assert.ok(p);
  assert.equal(p.goal, wish.goal);
  assert.equal(total(p), 50);
  assert.deepEqual(shortage(p), []);
  assert.ok(
    p.blocks.every(
      (b) => !b.exercise || (b.exercise.age <= 12 && b.exercise.size <= 12),
    ),
  );
  assert.equal(
    proposeDay({ ...wish, stock: { balls: 0 } }, [], [], en, topics),
    undefined,
  );
  assert.equal(addWeek(data, [p, p]), undefined);
  assert.equal(data.plans.length, 0);
  const done = completed(
    p,
    p.blocks.map((b) => b.min - 1),
  );
  const before = validate({
    ...data,
    plans: addWeek(data, [p]),
    log: [done],
    matches: [game],
  });
  const next = validate({
    ...before,
    matches: [{ ...game, date: "2026-01-04" }],
  });
  assert.deepEqual(before.log, next.log);
  assert.deepEqual(before.plans, next.plans);
  assert.deepEqual(next.log[0].micro, {
    load: "medium",
    dates: ["2026-01-01"],
  });
  assert.equal(addWeek(next, [p]), undefined);
  assert.equal(addWeek({ ...next, plans: [] }, [p]), undefined);
  assert.equal(addWeek(data, [p])?.length, 1);
});

test("weekly report and booking keep the original team after rename and name reuse", () => {
  const date = "2025-12-01";
  const a = { ...team, id: "A", name: "U11" };
  const b = { ...team, id: "B", name: "U10" };
  const old = { ...fresh().draft, date, team: "U10" };
  const data = validate({ ...fresh(), teams: [a,b], log: [
    {...old, attendance: {team:"A", here:[], guests:0, of:0}}
  ]});
  const first = {...old, teamId:a.id, team:a.name};
  const second = {...old, teamId:b.id};
  assert.equal(sameGroup(data,data.log[0],first),true);
  assert.equal(sameGroup(data,data.log[0],second),false);
  assert.equal(occupied(data,first),true);
  assert.equal(occupied(data,second),false);
  const planned = { ...data, log: [], plans: [first] };
  assert.equal(occupied(planned, { date, team: a.name, teamId: a.id }), true);
  assert.equal(occupied(planned, { date, team: b.name, teamId: b.id }), false);
  assert.equal(addWeek(data,[first]),undefined);
  assert.equal(addWeek(data,[second])?.length,1);
  assert.equal(sameGroup(data,old,second),false);
  assert.equal(sameGroup({...data,log:[]},old,second),true);
  assert.equal(sameGroup({...data,log:[],retiredTeamNames:["u10"]},old,second),false);
  assert.equal(validate({...data,plans:[first]}).plans[0].teamId,"A");
});
