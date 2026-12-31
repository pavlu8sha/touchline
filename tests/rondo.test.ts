import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SkinnedMesh } from "three";
import { rondo } from "../src/rondo.ts";
import { readDrill } from "../src/data.ts";
import { choreography } from "../src/motion.ts";

test("rondo: five passes under pressure, without playing through the defender", () => {
  const moves = choreography(readDrill(rondo));
  assert.equal(moves.seconds, 6);
  const receivers = [1, 2, 0, 1, 0];
  let from = 0;
  receivers.forEach((to, i) => {
    assert.equal(moves.pose("blue" + from, (i + 0.5) / 6)?.kick, 0);
    assert.equal(moves.pose("blue" + to, (i + 1) / 6)?.receive, 0);
    from = to;
  });
  const trail = moves.trail("ballball")!;
  assert.ok(trail.length >= 180);
  trail.forEach((b, i) => {
    const defender = moves.pose("red3", i / (trail.length - 1))!;
    assert.ok(Math.hypot(b.x - defender.x, b.z - defender.z) > 0.75);
  });
});
test("embedded GLB contains a complete weighted skeleton, with no external textures", async () => {
  const bytes = readFileSync(new URL("../src/athlete.glb", import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    "",
  );
  const mesh = gltf.scene.getObjectByName("Athlete");
  assert.ok(mesh instanceof SkinnedMesh);
  assert.equal(mesh.skeleton.bones.length, 17);
  const { skinWeight: w, skinIndex: j } = mesh.geometry.attributes;
  let blended = 0;
  for (let i = 0; i < w.count; i++) {
    assert.ok(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-6);
    assert.ok(j.getX(i) < 17 && j.getY(i) < 17);
    if (w.getX(i) > 0 && w.getY(i) > 0) blended++;
  }
  assert.ok(blended > 100);
  for (const part of ["Hip", "Knee", "Ankle", "Shoulder", "Elbow", "Wrist"])
    for (const side of ["L", "R"])
      assert.ok(mesh.skeleton.getBoneByName(part + side));
});

import { sportswear } from "../src/sportswear.ts";
test("athlete variants keep boots and joints aligned, with distinct hair and finite normals", async () => {
  const bytes = readFileSync(new URL("../src/athlete.glb", import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  const source = (gltf.scene.getObjectByName("Athlete") as SkinnedMesh).geometry;
  const heights = new Set<number>();
  for (const n of [1,2,3,4]) {
    const geometry = source.clone();
    const material = sportswear(geometry,n===4,n);
    const {position,normal,finish} = geometry.attributes;
    assert.ok(normal.array.every(Number.isFinite));
    assert.ok(finish.array.every(Number.isFinite));
    assert.ok(position.count < 20000);
    let top = 0;
    for(let i=0;i<position.count;i++){
      const h=position.getY(i);
      top=Math.max(top,h);
      if(h<1.55) assert.equal(h,source.attributes.position.getY(i));
    }
    heights.add(top);
    geometry.dispose();
    material.dispose();
  }
  assert.equal(heights.size,4);
});

import { surfaceMap } from "../src/surfaces.ts";
test("material tiles are deterministic and filter detail at distance", () => {
  const a = surfaceMap(), b = surfaceMap();
  assert.deepEqual(a.image.data, b.image.data);
  assert.equal(a.generateMipmaps, true);
  for (let channel=0;channel<3;channel++){
    const samples = new Set<number>();
    for(let i=channel;i<a.image.data.length;i+=4) samples.add(a.image.data[i]);
    assert.ok(samples.size > 8);
  }
  a.dispose();
  b.dispose();
});
