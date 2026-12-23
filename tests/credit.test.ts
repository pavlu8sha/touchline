import test from "node:test";
import assert from "node:assert/strict";
import {
  derive,
  locked,
  plain,
  publish,
  signed,
  taken,
} from "../src/credit.ts";
import {
  decode,
  decodeDrill,
  encode,
  encodeDrill,
  sign,
  signDrill,
} from "../src/share.ts";
import { template } from "../src/program.ts";
import { academy } from "../src/academy.ts";
import { uid, validate, fresh } from "../src/data.ts";
const t = (s: string) => s.split("|")[0];
const own = () => ({ ...structuredClone(academy[0]), id: uid(), name: "Своя" });
test("a saved change counts versions, a new name starts again", () => {
  const first = { name: "А", credit: { ...plain, author: "Т" } };
  assert.equal(derive(undefined, "А").version, 1);
  assert.equal(derive(first, "А").version, 2);
  assert.equal(derive(first, "Б").version, 1);
  assert.equal(derive(first, "А", true).from, "Touchline");
});
test("a received drill keeps its author and becomes a source when changed", async () => {
  const d = signDrill(own(), "Тренер А", academy);
  const got = await decodeDrill(await encodeDrill(d, academy), academy);
  assert.equal(signed(got.credit), "Тренер А · v1");
  assert.equal(locked(got), false);
  assert.equal(signDrill(got, "Тренер Б", academy), got);
  const changed = derive(got, got.name);
  assert.deepEqual(changed, { ...plain, from: "Тренер А · v1" });
});
test("the author's ban on changes travels, their own copy stays open", async () => {
  const d = {
    ...own(),
    credit: { author: "Тренер А", version: 3, remix: false },
  };
  assert.equal(locked(d), false);
  const got = await decodeDrill(await encodeDrill(d, academy), academy);
  assert.equal(locked(got), true);
  assert.equal(got.credit!.version, 3);
});
test("a plan gets a new version only after a change", () => {
  const p = template(1, 1, t);
  const one = sign(p, "Т", academy).credit;
  const same = sign({ ...p, credit: one }, "Т", academy).credit;
  const next = sign({ ...p, goal: "Другая", credit: one }, "Т", academy).credit;
  assert.deepEqual(
    [one, same, next].map((c) => c!.version),
    [1, 1, 2],
  );
});
test("a plan link signs own drills and leaves catalogue ones alone", async () => {
  const p = {
    ...template(1, 1, t),
    blocks: [
      { min: 10, note: "", exercise: own() },
      { min: 10, note: "", exercise: academy[1] },
    ],
  };
  const back = await decode(
    await encode(sign(p, "Т", academy), academy),
    academy,
  );
  assert.equal(signed(back.credit), "Т · v1");
  assert.equal(back.credit!.mark, undefined);
  assert.equal(signed(back.blocks[0].exercise!.credit), "Т · v1");
  assert.equal(back.blocks[1].exercise!.credit, undefined);
  assert.deepEqual(taken(back.credit), {
    author: "",
    version: 0,
    from: "Т · v1",
  });
});
test("libraries saved before signatures still open", () => {
  const old = { ...fresh(), own: [own()] };
  assert.equal(validate(old).own[0].credit, undefined);
  assert.equal(publish(undefined, "Т", "x").version, 1);
});
