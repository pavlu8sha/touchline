import { sportswear } from "./sportswear";
import { stride } from "./stride";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import url from "./athlete.glb?inline";
import type { Pose } from "./motion";
let source: T.Group | undefined;
export async function loadAthlete() {
  if (source) return;
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      o.geometry.computeVertexNormals();
      if (o.skeleton.bones.length !== 17) throw Error("Unexpected athlete rig");
    }
  });
  source = gltf.scene;
}
export function athlete(
  red: boolean,
  n: number,
  seconds: number,
  sample: (t: number) => Pose,
  ball: (t: number) => { x: number; z: number },
) {
  if (!source) throw Error("Athlete not ready");
  const g = clone(source);
  const mesh = g.getObjectByName("Athlete") as T.SkinnedMesh;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const geometry = (mesh.geometry = mesh.geometry.clone());
  const mat = (mesh.material = sportswear(geometry, red, n));
  const chest = g.getObjectByName("Chest")!;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "bold 106px sans-serif";
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.fillText(String(n), 64, 100);
  const map = new T.CanvasTexture(canvas);
  const print = new T.Mesh(
    new T.PlaneGeometry(0.184, 0.184),
    new T.MeshLambertMaterial({ map, transparent: true }),
  );
  print.rotation.y = Math.PI;
  print.position.set(0, 0.062, -0.134);
  chest.add(print);
  const pose = stride(g, red, seconds, sample, ball);
  return {
    g,
    pose,
    dispose() {
      mesh.skeleton.dispose();
      geometry.dispose();
      mat.dispose();
      map.dispose();
      print.material.dispose();
      print.geometry.dispose();
    },
  };
}

/** A fresh copy of the model, once it has loaded. */
export const rig = () => source && (clone(source) as T.Group);
