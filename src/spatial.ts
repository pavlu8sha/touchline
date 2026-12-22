import { interpolate, type Drill, type Piece } from "./data.ts";
export function dimensions(field: string) {
  const m = field.match(/(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)/i);
  const [w, h] = m
    ? m.slice(1).map((n) => Number(n.replace(",", ".")))
    : [0, 0];
  return w >= 6 && h >= 5 && w <= 120 && h <= 100 ? [w, h] : [30, 16];
}
// Constant rolling resistance, with the arrival locked to the authored timestamp.
export function roll(t: number) {
  return t + 0.26 * t * (1 - t);
}
export function trajectory(a: Piece, b: Piece, u: number) {
  const m = b.motion;
  const t = m
    ? Math.min(1, Math.max(0, (100 * u - m.start) / (m.end - m.start)))
    : u;
  const f =
    a.type === "ball"
      ? m?.action === "shot"
        ? t + 0.09 * t * (1 - t)
        : m?.action === "carry"
          ? t + 0.035 * Math.sin(6 * Math.PI * t)
          : roll(t)
      : t;
  if (f <= 0) return { x: a.x, y: a.y };
  if (f >= 1) return { x: b.x, y: b.y };
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const bend = ((m?.curve ?? 0) * 4 * f * (1 - f)) / (Math.hypot(dx, dy) || 1);
  return {
    x: Math.min(300, Math.max(0, a.x + dx * f - dy * bend)),
    y: Math.min(150, Math.max(0, a.y + dy * f + dx * bend)),
  };
}
export function playback(d: Drill) {
  const frame = d.frames[0];
  const arrows = frame.filter(
    (p) =>
      p.x2 !== undefined &&
      p.y2 !== undefined &&
      ["pass", "run", "dribble"].includes(p.type),
  );
  const routes = new Map<string, Piece[]>();
  if (d.frames.length === 1) {
    for (const a of arrows) {
      const players = a.type === "run" || a.type === "dribble";
      for (const ball of a.type === "dribble" ? [false, true] : [!players]) {
        const candidates = frame.filter((p) =>
          ball ? p.type === "ball" : ["blue", "red"].includes(p.type),
        );
        const distance = (p: Piece) => {
          const last = routes.get(p.id)?.at(-1);
          return Math.hypot(a.x - (last?.x2 ?? p.x), a.y - (last?.y2 ?? p.y));
        };
        const p = candidates.sort((a, b) => distance(a) - distance(b))[0];
        if (p && (distance(p) < 45 || (ball && candidates.length === 1)))
          routes.set(p.id, [...(routes.get(p.id) ?? []), a]);
      }
    }
  }
  const steps = Math.max(
    d.frames.length - 1,
    ...Array.from(routes.values(), (r) => r.length),
  );
  const seconds = steps * (d.tempo ?? 1.4);
  function at(progress: number) {
    const t = Math.min(1, Math.max(progress, 0)) * steps;
    if (d.frames.length > 1) {
      const i = Math.min(Math.floor(t), steps - 1);
      const u = t - i;
      const next = d.frames[i + 1];
      return interpolate(d.frames[i], next, u).map((p) => {
        const start = d.frames[i].find((o) => o.id === p.id);
        if (!start) return p;
        const target = next.find((o) => o.id === p.id);
        if (!target || (!target.motion && p.type !== "ball")) return p;
        return { ...p, ...trajectory(start, target, u) };
      });
    }
    return frame.map((p) => {
      const route = routes.get(p.id);
      if (!route) return p;
      const i = Math.min(route.length - 1, Math.floor(t)),
        a = route[i],
        u = Math.min(1, t - i),
        f =
          p.type !== "ball"
            ? u
            : a.type === "dribble"
              ? u + 0.04 * Math.sin(6 * Math.PI * u)
              : roll(u);
      const x = route[i - 1]?.x2 ?? p.x,
        y = route[i - 1]?.y2 ?? p.y;
      const dx = a.x2! - x,
        dy = a.y2! - y,
        bend = ((a.bend ?? 0) * 2 * f * (1 - f)) / (Math.hypot(dx, dy) || 1);
      return {
        ...p,
        x: x + dx * f - dy * bend,
        y:
          y +
          dy * f +
          dx * bend +
          (a.type === "dribble" && p.type === "ball"
            ? 6 * Math.sin(Math.PI * f)
            : 0),
      };
    });
  }
  return { at, seconds, illustration: routes.size > 0 };
}

// Use metres along the authored path, independent of frame rate and seek history.
export function movement(d: Drill, play = playback(d)) {
  const [w, h] = dimensions(d.field);
  const delta = (a: Piece, b: Piece) => ({
    dx: ((b.x - a.x) * w) / 300,
    dz: ((b.y - a.y) * h) / 150,
  });
  const length = (a: Piece, b: Piece) => {
    const { dx, dz } = delta(a, b);
    return Math.hypot(dx, dz);
  };
  const frames = d.frames.map((frame) => new Map(frame.map((p) => [p.id, p])));
  const travelled: Map<string, number>[] = [];
  for (const [i, frame] of frames.entries()) {
    const distances = new Map<string, number>();
    for (const p of frame.values()) {
      const prev = frames[i - 1]?.get(p.id);
      distances.set(
        p.id,
        prev ? (travelled[i - 1].get(p.id) ?? 0) + length(prev, p) : 0,
      );
    }
    travelled.push(distances);
  }
  return (progress: number, points: Piece[]) => {
    const i = Math.floor(progress * (frames.length - 1));
    const window = play.seconds ? 0.045 / play.seconds : 0;
    const left = Math.max(progress - window, 0),
      right = Math.min(progress + window, 1);
    const sample = (t: number) => new Map(play.at(t).map((p) => [p.id, p]));
    const before = sample(left),
      after = sample(right);
    const balls = points.filter((p) => p.type === "ball");
    return (p: Piece) => {
      const start = frames[i].get(p.id) ?? p;
      const distance = (travelled[i].get(p.id) ?? 0) + length(start, p);
      const { dx, dz } = delta(before.get(p.id) ?? p, after.get(p.id) ?? p);
      const speed =
        Math.hypot(dx, dz) / Math.max(0.001, (right - left) * play.seconds);
      const pace = Math.min(1, speed / 3);
      let nearest: Piece | undefined,
        gap = Infinity;
      for (const ball of balls) {
        const range = length(p, ball);
        if (range < gap) {
          nearest = ball;
          gap = range;
        }
      }
      const face = nearest && gap < 3 ? delta(p, nearest) : null;
      const yaw =
        speed > 0.05
          ? Math.atan2(dx, dz)
          : face
            ? Math.atan2(face.dx, face.dz)
            : p.type === "blue"
              ? Math.PI / 2
              : -Math.PI / 2;
      const touch =
        nearest && gap < 0.9 ? Math.max(0, 1 - Math.abs(gap - 0.48) / 0.42) : 0;
      return { distance, pace, yaw, touch, dx, dz };
    };
  };
}
