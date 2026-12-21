import test from "node:test";
import assert from "node:assert/strict";
import { decode, encode, pack, roomy, unpack } from "../src/share.ts";
import { sample } from "../src/club.ts";
import { library, template } from "../src/program.ts";
import { methods } from "../src/cycle.ts";
import { academy } from "../src/academy.ts";
import { type Plan, readPlan, uid } from "../src/data.ts";
const catalogue = [...library, ...methods, ...academy];
const t = (s: string) => s.split("|")[0];
const strip = (p: Plan) => {
  const { id: _, stock: __, ...rest } = readPlan(p);
  return { ...rest, review: "" };
};
test("catalogue plans survive the link and stay short", async () => {
  for (const p of [
    template(1, 1, t),
    template(0, 0, t),
    sample(2, t),
    sample(5, t),
  ]) {
    const code = await encode(p, catalogue);
    assert.match(code, /^[\w-]+$/);
    assert.ok(code.length < 1200, String(code.length));
    const back = await decode(code, catalogue);
    assert.notEqual(back.id, p.id);
    assert.deepEqual(strip(back), strip(p));
  }
});
test("own animated drills keep their shape, order and piece identity", async () => {
  const own = {
    ...structuredClone(academy[0]),
    id: uid(),
    name: "Своё 😀 | схема",
  };
  const names = new Map<string, string>();
  for (const f of own.frames)
    for (const o of f) {
      if (!names.has(o.id)) names.set(o.id, uid());
      o.id = names.get(o.id)!;
    }
  const p = {
    ...template(1, 1, t),
    blocks: [{ min: 12, note: "", exercise: own }],
  };
  const code = await encode(p, catalogue);
  assert.ok(code.length < roomy);
  const d = (await decode(code, catalogue)).blocks[0].exercise!;
  assert.equal(d.name, own.name);
  assert.equal(d.frames.length, own.frames.length);
  assert.deepEqual(
    d.frames.map((f) =>
      f.map(({ id: _, bend: __, ...o }) =>
        JSON.stringify(o, Object.keys(o).sort()),
      ),
    ),
    own.frames.map((f) =>
      f.map(({ id: _, bend: __, ...o }) =>
        JSON.stringify(o, Object.keys(o).sort()),
      ),
    ),
  );
  assert.equal(d.frames[0][3].id, d.frames[2][3].id);
});
test("an edited catalogue drill is sent in full", async () => {
  const p = template(1, 1, t);
  p.blocks[1].exercise = { ...p.blocks[1].exercise!, rules: "Мои правила" };
  const back = await decode(await encode(p, catalogue), catalogue);
  assert.equal(back.blocks[1].exercise!.rules, "Мои правила");
});
test("the private review and stock are not sent", () => {
  const p = { ...template(1, 1, t), review: "Секрет", stock: { balls: 3 } };
  const text = JSON.stringify(pack(p, catalogue));
  assert.ok(!text.includes("Секрет") && !text.includes("stock"));
});
test("damaged, foreign and oversized links are refused", async () => {
  const code = await encode(template(1, 1, t), catalogue);
  await assert.rejects(decode(code.slice(0, -20), catalogue));
  await assert.rejects(decode("%%%", catalogue));
  await assert.rejects(decode("A".repeat(200_001), catalogue));
  const good = pack(template(1, 1, t), catalogue);
  assert.throws(() => unpack({ ...good, v: 2 }, catalogue));
  assert.throws(() =>
    unpack({ ...good, blocks: [[5, "", "", ["nope", 1, 0]]] }, catalogue),
  );
  assert.throws(() => unpack({ ...good, players: 1e9 }, catalogue));
  const bomb = new Response(
    new Blob(["0".repeat(3_000_000)])
      .stream()
      .pipeThrough(new CompressionStream("deflate-raw")),
  );
  const packed = Buffer.from(await bomb.arrayBuffer()).toString("base64url");
  await assert.rejects(decode(packed, catalogue), /too big/);
});
