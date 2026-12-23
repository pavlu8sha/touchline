import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { squad } from "../src/squad.ts";

const { scene: source } = await new GLTFLoader().parseAsync(
  Uint8Array.from(readFileSync(new URL("../src/athlete.glb", import.meta.url)))
    .buffer,
  "",
);
const kit = {
  shirt: 0xff0000,
  shorts: 0x00ff00,
  skin: 0x0000ff,
  hair: 0xffff00,
  keeper: false,
  number: new T.Texture(),
};
const copy = () => clone(source) as T.Group;
const shape = (g: T.Object3D) =>
  (g.getObjectByName("Athlete") as T.SkinnedMesh).geometry;

test("without a loaded model there is no squad", () => {
  assert.equal(
    squad(() => undefined, 12, false),
    undefined,
  );
});
test("one foot always stands on the grass and none goes under it", () => {
  const { g, limbs, settle } = squad(copy, 12, false)!.member(kit);
  for (let a = -1; a <= 1; a += 0.1)
    for (const bend of [0, 0.4, 1.2]) {
      limbs.forEach(({ leg, knee, side }) => {
        leg.rotation.x = a * side;
        knee.rotation.x = side > 0 ? bend : 0.2;
      });
      settle(0, 0);
      g.updateMatrixWorld(true);
      const soles = ["AnkleL", "AnkleR"].flatMap((name) =>
        [-0.065, 0.18].map(
          (z) =>
            g.getObjectByName(name)!.localToWorld(new T.Vector3(0, -0.064, z))
              .y,
        ),
      );
      assert.ok(Math.abs(Math.min(...soles)) < 1e-6, `${a} ${bend} ${soles}`);
    }
});
test("a crowd is drawn with far fewer triangles and the same colours", () => {
  const full = shape(squad(copy, 12, false)!.member(kit).g),
    small = shape(squad(copy, 12, true)!.member(kit).g);
  assert.ok(small.index!.count < full.index!.count / 3);
  for (const g of [full, small]) {
    const finish = g.getAttribute("finish");
    assert.equal(finish.itemSize, 4);
    assert.ok(finish.array.includes(1));
    const seen = new Set<string>(),
      c = g.getAttribute("color");
    for (let i = 0; i < c.count; i++)
      seen.add([c.getX(i), c.getY(i), c.getZ(i)].join());
    for (const own of ["1,0,0", "0,1,0", "0,0,1", "1,1,0"])
      assert.ok(seen.has(own), own);
  }
});
test("players of one kit share a shape, small children have larger heads", () => {
  const team = squad(copy, 6, false)!,
    a = team.member(kit),
    b = team.member(kit);
  assert.equal(shape(a.g), shape(b.g));
  assert.notEqual(shape(a.g), shape(team.member({ ...kit, shirt: 1 }).g));
  assert.ok(a.head.scale.x > 1.1);
  assert.equal(squad(copy, 16, false)!.member(kit).head.scale.x, 1);
});
