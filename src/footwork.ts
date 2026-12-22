import { gaits } from "./gaits.ts";

export function sampleGait(
  name: keyof typeof gaits,
  phase: number,
  mirror = false,
) {
  const frames = gaits[name].values;
  const loop = name === "run";
  const f = loop
    ? (phase - Math.floor(phase)) * frames.length
    : Math.max(0, Math.min(1, phase)) * (frames.length - 1);
  const i = Math.floor(f),
    next = frames[(i + 1) % frames.length];
  const v = frames[i].map((a, k) => a + (next[k] - a) * (f - i));
  if (!mirror) return v;
  return [
    v[0],
    -v[1],
    -v[2],
    v[3],
    v[8],
    -v[9],
    v[10],
    v[11],
    v[4],
    -v[5],
    v[6],
    v[7],
  ];
}

// Hip-space channels: spine pitch/roll, chest yaw, hip bounce, then
// shoulder pitch/abduction, elbow flexion and ankle clearance per side.
export function footwork(
  cycle: number,
  effort: number,
  twist: number,
  lateral: number,
  receive: number,
) {
  const v = [0.11, 0, 0, 0, -0.12, -0.21, 0.38, 0, -0.12, 0.21, 0.38, 0];
  function layer(
    name: keyof typeof gaits,
    phase: number,
    weight: number,
    mirror = false,
  ) {
    if (!weight) return;
    const frame = sampleGait(name, phase, mirror);
    for (let i = 0; i < v.length; i++) v[i] += (frame[i] - v[i]) * weight;
  }
  // Mid-stance for the left leg coincides with frame 83.
  layer("run", cycle + 0.305, effort * 0.8);
  // Only use the centre of the cut as the heading changes. The
  // authored path owns translation and absolute yaw.
  const cut = Math.abs(twist);
  layer("turn", 0.28 + 0.35 * cut, cut * 0.78, twist < 0);
  const step = cycle - Math.floor(cycle);
  layer(
    "step",
    step,
    Math.abs(lateral) * 0.64 * Math.sin(Math.PI * step) ** 2,
    lateral > 0,
  );
  if (Math.abs(receive) < 0.25)
    layer(
      "stop",
      0.5 + receive * 2,
      0.88 * Math.cos(Math.PI * receive * 2) ** 2,
    );
  return v;
}
