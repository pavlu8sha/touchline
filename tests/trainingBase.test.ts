import test from "node:test";
import assert from "node:assert/strict";
import {Box3,Vector3} from "three";
import { trainingBase,turfMaps } from "../src/trainingBase.ts";

test("infrastructure clears the playable rectangle and hides on the camera side",()=>{
  for(const [w,h] of [[10,10],[105,68],[20,35]]){
    const base=trainingBase(w,h);
    base.root.updateMatrixWorld();
    const field = new Box3(new Vector3(-w/2,0,-h/2),new Vector3(w/2,9,h/2));
    assert.equal(base.root.children.length,4);
    for(const side of base.root.children){
      assert.ok(!new Box3().setFromObject(side).intersectsBox(field));
      base.update(side.position.clone().multiplyScalar(2));
      assert.equal(side.visible,false);
      base.update(side.position.clone().negate());
      assert.equal(side.visible,true);
    }
    base.dispose();
  }
});
test("turf remains at metre scale and repeats deterministically",()=>{
  const a=turfMaps(10,20), b=turfMaps(40,50);
  for(const key of ["normalMap","roughnessMap"] as const){
    assert.deepEqual(a[key].image.data,b[key].image.data);
    assert.deepEqual(a[key].repeat.toArray(),[5,10]);
    assert.equal(a[key].generateMipmaps,true);
    a[key].dispose();
    b[key].dispose();
  }
});
