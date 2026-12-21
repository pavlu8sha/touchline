import { interpolate, type Drill, type Piece } from "./data.ts";
export function dimensions(field: string) {
  const m = field.match(/(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)/i);
  const [w, h] = m
    ? m.slice(1).map((n) => Number(n.replace(",", ".")))
    : [0, 0];
  return w >= 6 && h >= 5 && w <= 120 && h <= 100 ? [w, h] : [30, 16];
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
      return interpolate(d.frames[i], d.frames[i + 1], t - i);
    }
    return frame.map((p) => {
      const route = routes.get(p.id);
      if (!route) return p;
      const i = Math.min(route.length - 1, Math.floor(t)),
        a = route[i],
        f = Math.min(1, t - i);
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
          (a.type === "dribble" && p.type === "ball" ? 8 * f : 0),
      };
    });
  }
  return { at, seconds, illustration: routes.size > 0 };
}
