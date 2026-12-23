import * as T from "three";
import { fabric } from "./sportswear.ts";
/* The skinned athlete for every drill. Poses come from the scene, which turns
   the same joints on this model and on the simple one. */
export type Limb = Record<"leg" | "knee" | "arm" | "elbow", T.Object3D> & {
  side: number;
};
export type Body = {
  g: T.Object3D;
  body: T.Object3D;
  head: T.Object3D;
  limbs: Limb[];
  /** Height of the hips when standing, before scaling. */
  hips: number;
  /** Shoulder to glove. */
  reach: number;
  /** Put the lowest foot on the grass. `fallen` is 1 in a dive. */
  settle(drop: number, fallen: number): void;
};
export type Kit = {
  shirt: number;
  shorts: number;
  skin: number;
  hair: number;
  keeper: boolean;
  number: T.Texture;
};
/** Colours painted on the model by scripts/rondo.py, in the order of `Kit`. */
const painted = [0x15458b, 0x142039, 0xb47654, 0x231a16];
const THIGH = 0.443,
  SHIN = 0.423,
  HIPS = 0.94;

/** Merge vertices closer than a cell. Crowds are seen from afar. */
function thin(g: T.BufferGeometry, cell: number) {
  const at = g.getAttribute("position"),
    tint = g.getAttribute("color"),
    bone = g.getAttribute("skinIndex"),
    seen = new Map<string, number>(),
    index = g.getIndex()!,
    out: number[] = [];
  const same = Array.from({ length: at.count }, (_, i) => {
    const key = [
      ...[at.getX(i), at.getY(i), at.getZ(i)].map((n) => Math.round(n / cell)),
      Math.round(tint.getX(i) * 50),
      bone.getX(i),
    ].join();
    if (!seen.has(key)) seen.set(key, i);
    return seen.get(key)!;
  });
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => same[index.getX(i + k)]);
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  const used = [...new Set(out)],
    place = new Map(used.map((v, i) => [v, i])),
    small = new T.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const values = new (a.array.constructor as Float32ArrayConstructor)(
      used.length * a.itemSize,
    );
    used.forEach((v, i) => {
      for (let k = 0; k < a.itemSize; k++)
        values[i * a.itemSize + k] = a.array[v * a.itemSize + k];
    });
    small.setAttribute(
      name,
      new T.BufferAttribute(values, a.itemSize, a.normalized),
    );
  }
  small.setIndex(out.map((v) => place.get(v)!));
  return small;
}

/** `copy` returns a fresh model, or nothing until it has loaded. */
export function squad(
  copy: () => T.Group | undefined,
  age: number,
  crowd: boolean,
) {
  if (!copy()) return;
  const trash: { dispose(): void }[] = [],
    keep = <X extends { dispose(): void }>(x: X) => (trash.push(x), x),
    shapes = new Map<string, T.BufferGeometry>(),
    cloth = keep(fabric()),
    glove = keep(new T.SphereGeometry(1, 14, 10)),
    leather = keep(new T.MeshLambertMaterial({ color: 0xffffff })),
    plate = keep(new T.PlaneGeometry(0.22, 0.22)),
    refs = painted.map((c) =>
      [c >> 16, (c >> 8) & 255, c & 255].map((n) => (n / 255) ** 2.2),
    );
  let base: T.BufferGeometry | undefined;
  function dressed(mesh: T.SkinnedMesh, kit: Kit) {
    const key = [kit.shirt, kit.shorts, kit.skin, kit.hair].join();
    const known = shapes.get(key);
    if (known) return known;
    if (!base) {
      base = keep(crowd ? thin(mesh.geometry, 0.021) : mesh.geometry.clone());
      base.computeVertexNormals();
    }
    const g = keep(base.clone()),
      colors = g.getAttribute("color"),
      height = g.getAttribute("position"),
      finish = new T.BufferAttribute(new Float32Array(colors.count * 4), 4),
      own = [kit.shirt, kit.shorts, kit.skin, kit.hair].map(
        (c) => new T.Color(c),
      );
    for (let i = 0; i < colors.count; i++) {
      const k = refs.findIndex(
        ([r, green, b]) =>
          Math.abs(r - colors.getX(i)) +
            Math.abs(green - colors.getY(i)) +
            Math.abs(b - colors.getZ(i)) <
          0.001,
      );
      if (own[k]) colors.setXYZ(i, own[k].r, own[k].g, own[k].b);
      /* Boots shine, cloth does not. */
      const rough =
        height.getY(i) < 0.112 ? 0.34 : k === 2 ? 0.61 : k ? 0.92 : 0.82;
      finish.setXYZW(i, k === 3 ? .69 : rough, k === 0 ? 1 : 0, k === 2 ? 1 : 0, k === 3 ? 1 : 0);
    }
    g.setAttribute("finish", finish);
    shapes.set(key, g);
    return g;
  }
  function member(kit: Kit): Body {
    const g = new T.Group(),
      model = copy()!,
      bone = (name: string) => model.getObjectByName(name)!,
      mesh = bone("Athlete") as T.SkinnedMesh,
      pelvis = bone("Pelvis"),
      head = bone("Head");
    g.add(model);
    mesh.geometry = dressed(mesh, kit);
    mesh.material = cloth;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    keep({ dispose: () => mesh.skeleton.dispose() });
    /* Small children have larger heads for their height. */
    head.scale.setScalar(1 + 0.024 * Math.max(0, Math.min(9, 14 - age)));
    const print = new T.Mesh(
      plate,
      keep(new T.MeshLambertMaterial({ map: kit.number, transparent: true })),
    );
    print.rotation.y = Math.PI;
    print.position.set(0, 0.05, -0.136);
    bone("Chest").add(print);
    const limbs = [-1, 1].map((side) => {
      const part = (name: string) => bone(name + (side > 0 ? "L" : "R"));
      if (kit.keeper) {
        const hand = new T.Mesh(glove, leather);
        hand.scale.set(0.056, 0.105, 0.05);
        hand.position.set(0, -0.085, 0.012);
        hand.castShadow = true;
        part("Wrist").add(hand);
      }
      return {
        side,
        leg: part("Hip"),
        knee: part("Knee"),
        ankle: part("Ankle"),
        arm: part("Shoulder"),
        elbow: part("Elbow"),
      };
    });
    return {
      g,
      body: bone("Spine"),
      head,
      limbs,
      hips: HIPS,
      reach: 0.62,
      settle(drop, fallen) {
        let stand = 0;
        for (const { leg, knee, ankle } of limbs) {
          const a = leg.rotation.x,
            shin = a + knee.rotation.x,
            level = Math.max(-0.7, Math.min(0.5, -shin)) * (1 - fallen);
          ankle.rotation.x = level;
          const foot = shin + level;
          /* Heel and toe below the ankle joint. */
          const sole = Math.max(
            ...[-0.065, 0.18].map(
              (z) => 0.064 * Math.cos(foot) + z * Math.sin(foot),
            ),
          );
          stand = Math.max(
            stand,
            (THIGH * Math.cos(a) + SHIN * Math.cos(shin)) *
              Math.cos(leg.rotation.z) +
              sole,
          );
        }
        pelvis.position.y = stand + (HIPS - drop - stand) * fallen;
      },
    };
  }
  return { member, dispose: () => trash.forEach((x) => x.dispose()) };
}
