import test from "node:test";
import assert from "node:assert/strict";
import { decode, decodeDrill, encode, encodeDrill } from "../src/share.ts";
import { freeName, toggle } from "../src/folders.ts";
import { guideLines, guides } from "../src/guides.ts";
import { academy } from "../src/academy.ts";
import { fresh, readDrill, uid, validate } from "../src/data.ts";

const own = () => ({
  ...structuredClone(academy[0]),
  id: uid(),
  name: "Моя схема",
  guides: [...guides],
});
test("one drawing travels in a link with its guides", async () => {
  const d = own(),
    back = await decodeDrill(await encodeDrill(d, academy), academy);
  assert.notEqual(back.id, d.id);
  assert.equal(back.name, d.name);
  assert.deepEqual(back.guides, ["thirds", "lanes"]);
  assert.equal(back.frames.length, d.frames.length);
});
test("a catalogue drill travels as its id", async () => {
  const code = await encodeDrill(academy[3], academy);
  assert.ok(code.length < 120, code);
  assert.equal((await decodeDrill(code, academy)).id, academy[3].id);
});
test("damaged, foreign and plan links are refused", async () => {
  const code = await encodeDrill(own(), academy);
  await assert.rejects(decodeDrill(code.slice(0, -9), academy));
  await assert.rejects(decodeDrill("%%%", academy));
  await assert.rejects(
    decodeDrill(await encode(fresh().draft, academy), academy),
  );
  await assert.rejects(decode(code, academy));
});
test("folders hold a drill once and keep names apart", () => {
  const list = [
    { id: "a", name: "Угловые", drills: [] as string[] },
    { id: "b", name: "Прессинг", drills: ["x"] },
  ];
  assert.equal(freeName(list, "  УГЛОВЫЕ "), undefined);
  assert.equal(freeName(list, "Угловые", "a"), "Угловые");
  assert.equal(freeName(list, "   "), undefined);
  const on = toggle(list, "a", "x");
  assert.deepEqual(
    on.map((f) => f.drills),
    [["x"], ["x"]],
  );
  assert.deepEqual(toggle(on, "a", "x"), list);
});
test("old libraries open and new fields survive a save", () => {
  assert.equal(validate(fresh()).folders, undefined);
  const data = {
    ...fresh(),
    own: [own()],
    folders: [{ id: "a", name: "A", drills: ["x"] }],
  };
  const back = validate(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(back.folders, data.folders);
  assert.deepEqual(back.own[0].guides, ["thirds", "lanes"]);
  assert.throws(() => readDrill({ ...own(), guides: ["other"] }));
});
test("guides stay inside the pitch and lanes are symmetric", () => {
  for (const pitch of ["full", "half", "blank"] as const) {
    const g = guideLines(pitch, guides);
    for (const x of g.x) assert.ok(x > g.left && x < g.right);
    g.y.forEach((y, i) =>
      assert.ok(
        Math.abs(y - g.top - (g.bottom - g.y[3 - i])) < 1e-9 ||
          pitch !== "blank",
      ),
    );
    assert.ok(
      g.y.every((y, i) => y > g.top && y < g.bottom && (!i || y > g.y[i - 1])),
    );
  }
  assert.deepEqual(guideLines("full").x, []);
});
