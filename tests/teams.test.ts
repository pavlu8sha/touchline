import test from "node:test";
import assert from "node:assert/strict";
import {
  better,
  findTeam,
  planTeam, selectTeam, unavailableTeam,
  present,
  readNames,
  renameTeam,
  rollFor,
  turnout,
} from "../src/teams.ts";
import { completed, empty, fresh, validate } from "../src/data.ts";
import { template } from "../src/program.ts";
import { pack, unpack } from "../src/share.ts";
import { snapshot } from "../src/cycle.ts";
import { library } from "../src/program.ts";
import { academy } from "../src/academy.ts";
const t = (s: string) => s.split("|")[0];
const team = {
  id: "g",
  name: "U10",
  age: 10,
  players: ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase() })),
};
const entry = (date: string, here: string[], guests = 0) => ({
  ...empty(),
  team: "U10",
  date,
  attendance: { team: "g", here, of: 3, guests },
});
test("pasted lists become names", () => {
  assert.deepEqual(readNames("1. Саша\n 2) Лука ,Нико;\n\n№ 7\n10"), [
    "Саша",
    "Лука",
    "Нико",
    "№ 7",
    "10",
  ]);
  assert.equal(readNames("x".repeat(90))[0].length, 40);
});
test("roll starts full, keeps marks and forgets removed players", () => {
  const p = { ...empty(), team: " u10 " };
  assert.equal(findTeam([team], p.team), team);
  assert.equal(findTeam([team], " "), undefined);
  assert.equal(present(rollFor(team, p)), 3);
  const marked = {
    ...p,
    attendance: { team: "g", here: ["a", "gone"], of: 4, guests: 2 },
  };
  assert.deepEqual(rollFor(team, marked).here, ["a"]);
  assert.equal(present(rollFor(team, marked)), 3);
  const other = { ...p, attendance: { team: "x", here: [], of: 1, guests: 0 } };
  assert.equal(present(rollFor(team, other)), 3);
});
test("turnout counts from a player's first session", () => {
  const log = [
    entry("2026-03-09", ["a", "c"], 5),
    entry("2026-03-02", ["a", "b"]),
    { ...empty(), team: "U10", date: "2026-03-04" },
  ];
  const s = turnout(team, log);
  assert.deepEqual([s.sessions, s.average, s.last], [2, 2, "2026-03-09"]);
  assert.deepEqual(
    s.players.map((x) => [x.came, x.of]),
    [
      [2, 2],
      [1, 2],
      [1, 1],
    ],
  );
});
test("attendance reaches the journal but not copies or links", () => {
  const p = {
    ...template(1, 1, t),
    date: "2026-03-02",
    attendance: { team: "g", here: ["secret-id"], of: 3, guests: 0 },
  };
  assert.deepEqual(
    completed(
      p,
      p.blocks.map((b) => b.min),
    ).attendance,
    p.attendance,
  );
  assert.equal(snapshot(p).attendance, undefined);
  const sent = pack(p, library);
  assert.ok(!JSON.stringify(sent).includes("secret-id"));
  assert.equal(
    unpack({ ...sent, attendance: p.attendance }, library).attendance,
    undefined,
  );
});
test("renaming moves plans ahead and leaves the journal alone", () => {
  const data = {
    ...fresh(),
    teams: [team],
    plans: [
      { ...empty(), team: "u10" },
      { ...empty(), team: "U12" },
    ],
    log: [entry("2026-03-02", ["a"])],
  };
  const next = validate({ ...data, ...renameTeam(data, "g", "Львы") });
  assert.deepEqual(
    next.plans.map((q) => q.team),
    ["Львы", "U12"],
  );
  assert.equal(next.log[0].team, "U10");
  assert.equal(turnout(next.teams![0], next.log).sessions, 1);
  const added = { id: "d", name: "D", added: "2026-03-05" };
  const joined = turnout({ ...team, players: [added] }, [
    entry("2026-03-02", ["a"]),
    entry("2026-03-09", ["a"]),
  ]).players[0];
  assert.deepEqual([joined.came, joined.of], [0, 1]);
  assert.throws(() => validate({ ...data, teams: [team, team] }));
  assert.doesNotThrow(() => validate(fresh()));
});
test("better drills leave fewer players waiting and do not repeat", () => {
  const list = [...library, ...academy];
  const p = { ...template(1, 1, t), age: 12 };
  for (let players = 1; players <= 30; players++)
    for (const b of p.blocks) {
      if (!b.exercise) continue;
      const q = { ...p, players },
        now = b.exercise.size > players ? players : players % b.exercise.size;
      const best = better(b.exercise, q, list);
      if (!now) assert.equal(best.length, 0);
      for (const a of best) {
        assert.ok(a.size <= players && players % a.size < now);
        assert.equal(a.topic, b.exercise.topic);
        assert.ok(!p.blocks.some((x) => x.exercise?.id === a.id));
      }
    }
});

test("deleted or renamed team cannot silently pass its plan or marks to a namesake", () => {
  const original = { ...entry("2026-01-01", ["a"]), teamId: team.id, team: team.name };
  const blue = { ...team, name: "U10 Blue" };
  const other = { ...team, id: "new", players: [{id:"z",name:"Z"}] };
  const data = validate({ ...fresh(), teams: [blue, other], log: [original], retiredTeamNames:["u10"] });
  const after = { ...data, teams: [other] };
  assert.equal(planTeam(data, original)?.id, team.id);
  assert.equal(planTeam(after, original), undefined);
  assert.ok(unavailableTeam(after, original));
  assert.equal(planTeam(after, {...original, attendance:undefined}), undefined);
  assert.equal(planTeam(after, {...original, teamId:other.id}), undefined);
  const legacy = { ...empty(), team:"U10" };
  assert.equal(planTeam(after, legacy), undefined);
  assert.equal(planTeam({...fresh(), teams:[other]}, legacy)?.id, other.id);
  const chosen = selectTeam(original, other);
  assert.equal(chosen.teamId, other.id);
  assert.equal(chosen.attendance, undefined);
  assert.equal(planTeam(after, chosen)?.players[0].id, "z");
  assert.equal(after.log[0].attendance?.team, team.id);
});
