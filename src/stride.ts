import { kicks } from "./kicks.ts";
// Two 120 Hz CMU captures, decimated to 40 Hz around the strike.
// Pitch/roll, shoulder yaw, both arms and striking ankle in hip space.
export function captureAt(index: number, time: number) {
  const clip = kicks[index % kicks.length].values;
  const t = Math.min(20, Math.max(0, 10 + time * 40));
  const i = Math.min(19, Math.floor(t));
  return clip[i].map((v, k) => v + (clip[i + 1][k] - v) * (t - i));
}
import * as T from "three";
import type { Pose } from "./motion.ts";
const clamp = (x: number) => Math.max(-1, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
export function stride(
  g: T.Object3D,
  red: boolean,
  seconds: number,
  sample: (t: number) => Pose,
  ball: (t: number) => { x: number; z: number },
) {
  const joint = (s: string) => g.getObjectByName(s) as T.Bone;
  const pelvis = joint("Pelvis"),
    spine = joint("Spine"),
    chest = joint("Chest"),
    head = joint("Head");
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
    const strike = !red && Math.abs(p.kick) < 0.25;
    const blend = strike
      ? smooth(Math.min(1, (0.25 - Math.abs(p.kick)) / 0.125))
      : 0;
    const take = captureAt(Math.floor(bound(t - p.kick)), p.kick);
    const mirror = -foot;
    const mix = (a: number, b: number) => a + (b - a) * blend;
    spine.rotation.x = mix(spine.rotation.x, take[0]);
    spine.rotation.z = mix(spine.rotation.z, take[1] * mirror);
    chest.rotation.y = mix(chest.rotation.y, take[2] * mirror);
    // Evaluate both targets before solving either leg. A shared pelvis
    // height keeps the support foot reachable when the body changes direction.
    const targets = legs.map(({ side }) => {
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
      const from = heading(bound(start + 0.39 / rate)),
        to = heading(bound(start + 2.39 / rate));
      let boot = from + wrap(to - from) * smooth(u);
      const a = plant(start + 0.39 / rate),
        b = plant(start + 2.39 / rate);
      const lift =
        Math.sin(Math.PI * u) * Math.min(0.19, a.distanceTo(b) * 0.19);
      a.lerp(b, smooth(u));
      a.y += lift;
      const strength =
        side === foot && !red ? Math.max(0, 1 - Math.abs(contact) / 0.27) : 0;
      const weight = smooth(strength);
      if (strike && side !== foot) {
        const anchor = plant(time);
        a.lerp(anchor, blend);
        boot += wrap(facing - boot) * blend;
      }
      if (weight) {
        const angle = Math.atan2(hit.x - p.x, hit.z - p.z);
        const reach = strike ? 0.18 : 0.18 - 0.07 * clamp(contact / 0.15);
        boot += wrap(angle - boot) * weight;
        a.lerp(
          new T.Vector3(
            hit.x - reach * Math.sin(angle),
            0.096,
            hit.z - reach * Math.cos(angle),
          ),
          weight,
        );
      }
      if (strike && side === foot) {
        // Scale the full soccer kick to a short ground pass. Preserve
        // recorded backswing and follow-through about the authored contact.
        const ankleTarget = new T.Vector3(
          mirror * take[9] * 0.24,
          Math.max(0, take[10]) * 0.55,
          take[11] * 0.52,
        );
        ankleTarget.applyAxisAngle(new T.Vector3(0, 1, 0), facing);
        a.addScaledVector(ankleTarget, blend);
      }
      a.sub(g.position).applyAxisAngle(new T.Vector3(0, 1, 0), -yaw);
      const horizontal = Math.hypot(a.x - side * 0.104, a.z);
      pelvis.position.y = Math.min(
        pelvis.position.y,
        a.y + Math.sqrt(Math.max(0.35, 0.8658 ** 2 - horizontal ** 2)),
      );
      return { a, lift, weight, boot };
    });
    legs.forEach(({ side, hip, knee, ankle, arm, elbow, wrist }, index) => {
      const { a, lift, weight, boot } = targets[index];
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
            new T.Euler(
              lift * 1.65 * (1 - blend),
              boot - yaw + side * (0.13 + 0.48 * weight),
              0,
            ),
          ),
        );
      arm.rotation.set(
        side * Math.sin(phase) * effort * 0.69 - 0.12,
        0.12 * side,
        side * (0.21 + 0.14 * effort + 0.24 * weight),
      );
      elbow.rotation.x = -0.38 - 0.73 * effort;
      const offset = side === foot ? 3 : 6;
      arm.rotation.x = mix(arm.rotation.x, take[offset]);
      arm.rotation.z = mix(arm.rotation.z, mirror * take[offset + 1]);
      elbow.rotation.x = mix(elbow.rotation.x, -take[offset + 2]);
      wrist.rotation.x = 0.08;
    });
  }
  return pose;
}
