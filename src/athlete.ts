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
const clamp = (x: number) => Math.max(-1, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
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
  const colors = geometry.getAttribute("color");
  const mat = (mesh.material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    side: T.DoubleSide,
  }));
  const kit = new T.Color(red ? 0xe53d1e : 0x1150af);
  const skin = new T.Color(
    [0xb97951, 0x804930, 0xc88965, 0x9e6041][red ? 3 : n - 1],
  );
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i),
      b = colors.getZ(i);
    if (b > 0.2 && r < 0.02) colors.setXYZ(i, kit.r, kit.g, kit.b);
    if (r > 0.44 && r < 0.5 && b < 0.12)
      colors.setXYZ(i, skin.r, skin.g, skin.b);
  }
  const joint = (s: string) => g.getObjectByName(s) as T.Bone;
  const pelvis = joint("Pelvis"),
    spine = joint("Spine"),
    chest = joint("Chest"),
    head = joint("Head");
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
  const legs = [1, -1].map((side) => {
    const part = (k: string) => joint(k + (side === 1 ? "L" : "R"));
    return {
      side,
      hip: part("Hip"),
      knee: part("Knee"),
      ankle: part("Ankle"),
      arm: part("Shoulder"),
      elbow: part("Elbow"),
      wrist: part("Wrist"),
    };
  });
  const bound = (t: number) => Math.max(0, Math.min(seconds, t));
  function rawHeading(t: number) {
    const p = sample(t),
      b = ball(t);
    const face = Math.atan2(b.x - p.x, b.z - p.z);
    const centre = Math.atan2(-p.x, -p.z);
    return red ? face : centre + wrap(face - centre) * 0.52;
  }
  // Smooth the change of facing when a pass crosses the defender.
  function heading(t: number) {
    const centre = rawHeading(t);
    return (
      centre +
      [-0.16, -0.08, 0.08, 0.16].reduce(
        (sum, delta) => sum + wrap(rawHeading(bound(t + delta)) - centre),
        0,
      ) /
        5
    );
  }
  // Plant each foot at a sampled world location. During the swing, solve
  // ankle position in hip space, then use two segment lengths to bend the knee.
  function pose(t: number) {
    const p = sample(t),
      yaw = heading(t),
      rate = red ? 3.5 : 2.5;
    const phase = t * rate * Math.PI;
    const look = ball(bound(t + 0.07));
    const effort = p.effort;
    const twist = clamp(
      wrap(heading(bound(t + 0.12)) - heading(bound(t - 0.12))),
    );
    g.position.set(p.x, 0, p.z);
    g.rotation.y = yaw;
    pelvis.position.y =
      0.897 - 0.036 * effort + 0.021 * effort * Math.cos(phase * 2);
    spine.rotation.set(
      0.11 + 0.15 * effort,
      0.12 * Math.sin(phase) * effort,
      -0.09 * twist,
    );
    chest.rotation.set(0.035, 0.18 * twist, 0.035 * Math.cos(phase) * effort);
    head.rotation.set(
      0.13,
      clamp(wrap(Math.atan2(look.x - p.x, look.z - p.z) - yaw)) * 0.76,
      0,
    );
    const contact = Math.abs(p.kick) < Math.abs(p.receive) ? p.kick : p.receive;
    const time = bound(t - contact);
    const hit = Number.isFinite(contact) ? ball(time) : look;
    const origin = sample(time),
      facing = heading(time);
    const foot =
      Math.sign(
        (hit.x - origin.x) * Math.cos(facing) -
          (hit.z - origin.z) * Math.sin(facing),
      ) || 1;
    for (const { side, hip, knee, ankle, arm, elbow, wrist } of legs) {
      const cycle = (t * rate) / 2 + (side > 0 ? 0 : 0.5);
      const start = ((Math.floor(cycle) - (side > 0 ? 0 : 0.5)) * 2) / rate;
      const u = Math.max(0, (cycle - Math.floor(cycle) - 0.39) / 0.61);
      const plant = (at: number) => {
        const q = sample(bound(at)),
          a = heading(bound(at));
        return new T.Vector3(
          q.x + side * 0.158 * Math.cos(a),
          0.079,
          q.z - side * 0.158 * Math.sin(a),
        );
      };
      const a = plant(start + 0.39 / rate),
        b = plant(start + 2.39 / rate);
      const lift =
        Math.sin(Math.PI * u) * Math.min(0.19, a.distanceTo(b) * 0.19);
      a.lerp(b, smooth(u));
      a.y += lift;
      const strength =
        side === foot && !red ? Math.max(0, 1 - Math.abs(contact) / 0.27) : 0;
      const weight = smooth(strength);
      if (weight) {
        const angle = Math.atan2(hit.x - p.x, hit.z - p.z);
        const reach = 0.18 - 0.07 * clamp(contact / 0.15);
        a.lerp(
          new T.Vector3(
            hit.x - reach * Math.sin(angle),
            0.096,
            hit.z - reach * Math.cos(angle),
          ),
          weight,
        );
      }
      a.sub(g.position).applyAxisAngle(new T.Vector3(0, 1, 0), -yaw);
      const x = a.x - side * 0.104,
        y = pelvis.position.y - a.y,
        z = a.z;
      const d = Math.min(0.8659, Math.max(0.18, Math.hypot(x, y, z)));
      const flex = Math.acos(
        clamp((d * d - 0.443 ** 2 - 0.423 ** 2) / (2 * 0.443 * 0.423)),
      );
      const upper =
        -Math.atan2(z, Math.hypot(x, y)) -
        Math.asin(clamp((0.423 * Math.sin(flex)) / d));
      const lateral = Math.atan2(x, y);
      hip.rotation.set(upper, 0, lateral, "ZXY");
      knee.rotation.x = flex;
      ankle.quaternion
        .copy(hip.quaternion)
        .multiply(knee.quaternion)
        .invert()
        .multiply(
          new T.Quaternion().setFromEuler(
            new T.Euler(lift * 1.65, side * (0.13 + 0.66 * weight), 0),
          ),
        );
      arm.rotation.set(
        side * Math.sin(phase) * effort * 0.69 - 0.12,
        0.12 * side,
        side * (0.21 + 0.14 * effort + 0.24 * weight),
      );
      elbow.rotation.x = -0.38 - 0.73 * effort;
      wrist.rotation.x = 0.08;
    }
  }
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
