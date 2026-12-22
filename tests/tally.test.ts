import test from "node:test";
import assert from "node:assert/strict";
import {
  addLabel,
  captioned,
  csv,
  key,
  kindsFor,
  length,
  moment,
  momentText,
  segments,
  tally,
} from "../src/tally.ts";
import { digest, review, type Mark, type Review } from "../src/review.ts";
import { fresh, validate } from "../src/data.ts";
const en = (s: string) => s.split("|")[1] ?? s,
  ru = (s: string) => s.split("|")[0];
const mark = (id: string, at: number, more: Partial<Mark> = {}): Mark => ({
  id,
  at,
  tag: 0,
  note: "",
  ...more,
});
const base: Review = {
  id: "r",
  title: "U12",
  team: "U12",
  date: "",
  source: { kind: "file", name: "a.mp4", size: 1 },
  marks: [],
  summary: "",
};
test("own types are unique, trimmed and keep a category", () => {
  const one = addLabel([], "  Перехват   мяча ", 3)!;
  assert.deepEqual(one, [{ name: "Перехват мяча", tag: 3 }]);
  assert.equal(addLabel(one, "перехват мяча", 1), undefined);
  assert.equal(addLabel(one, "ошибка", 1), undefined);
  assert.equal(addLabel(one, "Mistake", 1), undefined);
  assert.equal(addLabel(one, "   ", 1), undefined);
  const full = Array.from({ length: 24 }, (_, i) => ({
    name: "t" + i,
    tag: 0,
  }));
  assert.equal(addLabel(full, "new", 0), undefined);
});
test("a removed type stays available for marks that use it", () => {
  const all = kindsFor([], [mark("a", 1, { tag: 3, label: "Перехват" })]);
  assert.equal(all.length, 7);
  assert.equal(key(all[6]), "l:Перехват");
});
test("half and minute follow the kick-offs", () => {
  const r = { ...base, kickoff: { first: 120, second: 2000 } };
  assert.equal(moment(r, 60), undefined);
  assert.deepEqual(moment(r, 120), { half: 1, minute: 1 });
  assert.deepEqual(moment(r, 1999), { half: 1, minute: 32 });
  assert.deepEqual(moment(r, 2060), { half: 2, minute: 2 });
  assert.equal(momentText(r, 2060, ru), "2Т 2′");
  assert.equal(moment(base, 60), undefined);
  assert.deepEqual(moment({ ...base, kickoff: { second: 100 } }, 50), {
    half: 1,
    minute: undefined,
  });
});
test("events are counted by type, half and player", () => {
  const r = { ...base, kickoff: { first: 0, second: 100 } };
  const { kinds, players } = tally(r, [
    mark("a", 10, { tag: 1, player: "p1" }),
    mark("b", 110, { tag: 1, player: "p1" }),
    mark("c", 120, { tag: 0, player: "p1" }),
    mark("d", 130, { tag: 1, label: "Потеря", player: "p2" }),
  ]);
  assert.deepEqual(
    kinds.map((k) => [key(k), k.first, k.second, k.all]),
    [
      ["t:1", 1, 1, 2],
      ["t:0", 0, 1, 1],
      ["l:Потеря", 0, 1, 1],
    ],
  );
  assert.deepEqual(players, [
    { id: "p1", good: 1, bad: 2, all: 3 },
    { id: "p2", good: 0, bad: 1, all: 1 },
  ]);
});
test("the table is safe to open and quotes what it must", () => {
  const text = csv(
    { ...base, kickoff: { first: 0 } },
    [
      mark("b", 75, { note: '=HYPERLINK("x")' }),
      mark("a", 5, { tag: 1, label: "Loss", player: "p", note: "a; b\nc" }),
    ],
    () => "Ann",
    en,
    ";",
  );
  assert.equal(
    text,
    "Time;Second;Half;Minute;Type;Category;Player;Note;Link\r\n" +
      '0:05;5;1;1;Loss;Mistake;Ann;"a; b\nc";\r\n' +
      `1:15;75;1;2;Good;Good;;"'=HYPERLINK(""x"")";`,
  );
});
test("overlapping episodes are cut once", () => {
  const draw = [
    { id: "s", kind: "ring" as const, color: 0, points: [[0.5, 0.5]] },
  ] as Mark["draw"];
  const marks = [
    mark("c", 58, { draw }),
    mark("a", 10),
    mark("b", 14, { draw }),
    mark("late", 200, { draw }),
  ];
  assert.deepEqual(segments(marks, 60), [
    { from: 5, to: 22 },
    { from: 53, to: 60 },
  ]);
  assert.equal(length(marks, 60, 4), 17 + 7 + 8);
  assert.equal(captioned(marks, 6)?.id, "a");
  assert.equal(captioned(marks, 9)?.id, "b");
  assert.equal(captioned(marks, 40), undefined);
});
test("own types reach the plan, player names never do", () => {
  const r = review.parse({
    ...base,
    kickoff: { first: 0 },
    marks: [
      mark("a", 5, { tag: 1, label: "Потеря", player: "p1", note: "Рано" }),
      mark("b", 9),
    ],
  });
  assert.equal(
    digest(r, ru, (m) => !!m.label),
    "0:05 · Потеря · Рано",
  );
  const data = {
    ...fresh(),
    reviews: [r],
    labels: [{ name: "Потеря", tag: 1 }],
  };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
});
