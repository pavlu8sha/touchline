export type Shot = "rail" | "broadcast";
type Focus = (progress: number) => { x: number; z: number };

// Time-based camera rail. Seeking and offline rendering sample exactly the same path.
export function framing(
  shot: Shot,
  progress: number,
  seconds: number,
  aspect: number,
  size: number,
  focus: Focus,
) {
  const sample = (offset: number) =>
    focus(
      Math.min(1, Math.max(0, progress + offset / Math.max(0.01, seconds))),
    );
  const now = sample(0),
    later = sample(0.42),
    before = sample(-0.42);
  const low = shot === "rail";
  const lead = low ? 0.08 : 0.24;
  const spread = Math.hypot(later.x - before.x, later.z - before.z);
  const reach =
    (low ? 7.8 : 16) * size + Math.min(10, spread) * (low ? 0.38 : 0.82);
  return {
    x: now.x + (later.x - now.x) * lead,
    z: now.z + (later.z - now.z) * lead,
    y: (low ? 0.8 : 0.54) * size,
    reach: reach * Math.max(1, Math.min(2, 1 / aspect)),
    arc: (low ? 0.21 : 0.08) * Math.sin((progress - 0.5) * Math.PI),
  };
}
