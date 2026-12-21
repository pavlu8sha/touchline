import test from "node:test";
import assert from "node:assert/strict";
import { mirror, formation } from "../src/board.ts";
import { cycle, snapshot, methods, outline, slot } from "../src/cycle.ts";
import { fresh, validate } from "../src/data.ts";
const ru = (s: string) => s.split("|")[0];
test("formation and arrows survive two reflections", () => {
  const frame = [
    ...formation("4-2-3-1", "blue"),
    ...formation("4-3-3", "red"),
    { type: "pass" as const, x: 15, y: 20, x2: 55, y2: 70, bend: 24, id: "p" },
  ];
  assert.equal(new Set(frame.map((p) => p.id)).size, 23);
  for (const h of [true, false])
    assert.equal(
      JSON.stringify(mirror(mirror(frame, h), h)),
      JSON.stringify(frame),
    );
});
test("12 week cycle crosses year, personal copies are independent", () => {
  const plans = cycle(2, 0, "2026-12-29", "U12", 12, ru);
  assert.equal(new Set(plans.map((p) => p.date)).size, 36);
  assert.equal(plans[2].date, "2027-01-02");
  assert.throws(() => cycle(0, 11, "2026-12-29", "U12", 2, ru));
  const plan = snapshot({ ...plans[0], kickoff: "12:00", review: "private" });
  assert.equal(plan.date + plan.review, "");
  assert.equal(plan.kickoff, undefined);
  assert.notEqual(plan.id, plans[0].id);
  assert.notEqual(plan.blocks, plans[0].blocks);
  validate({
    ...fresh(),
    plans,
    own: methods,
    templates: [{ plan, name: "A", view: 3 }],
  });
});
test("slot exchange excludes personnel, private notes and review", () => {
  const p = cycle(0, 1, "2026-12-10", "U9", 1, ru)[0];
  const session = {
    format: "coach.session/1",
    date: p.date,
    time: "09:00",
    team: p.team,
    players: 10,
  };
  assert.throws(() => slot.parse({ ...session, children: [] }));
  assert.throws(() => slot.parse({ ...session, time: "24:00" }));
  p.blocks[0].note = "secret";
  const file = outline(
    {
      ...p,
      coach: "secret",
      review: "secret",
      kickoff: slot.parse(session).time,
      players: 10,
    },
    ru,
  );
  assert.ok(!file.includes("secret"));
  assert.equal(JSON.parse(file).time, session.time);
});
