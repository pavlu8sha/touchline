import { simulate } from "./duel.ts";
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
    m?.action === "loft"
      ? t
      : a.type === "ball"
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
// Monotone cubic Hermite. Stop on reversal and match velocity across adjacent runs.
function runAt(d: Drill, i: number, a: Piece, b: Piece, u: number) {
  if (!d.tactics || b.motion || u <= 0 || u >= 1) return trajectory(a, b, u);
  const prev = d.frames[i - 1]?.find((p) => p.id === a.id);
  const next = d.frames[i + 2]?.find((p) => p.id === a.id);
  const slope = (x: number, y: number) =>
    x * y > 0 ? (2 * x * y) / (x + y) : 0;
  const axis = (k: "x" | "y") => {
    const delta = b[k] - a[k];
    const left = prev && !a.motion ? slope(a[k] - prev[k], delta) : 0;
    const right = next && !next.motion ? slope(delta, next[k] - b[k]) : 0;
    return (
      a[k] +
      delta * u * u * (3 - 2 * u) +
      u * (1 - u) * ((1 - u) * left - u * right)
    );
  };
  return { x: axis("x"), y: axis("y") };
}
// Pair endpoints once. A defender crossing the path cannot steal a scripted ball.
export function possession(d: Drill, index: number, ball: Piece) {
  const [w, h] = dimensions(d.field),
    sx = w / 280,
    sy = h / 132;
  const a = d.frames[index],
    b = d.frames[index + 1];
  const nearest = (f: Piece[], p: Piece) => {
    let best: Piece | undefined,
      min = 1.15;
    for (const q of f) {
      if (q.type !== "blue" && q.type !== "red") continue;
      const gap = Math.hypot((p.x - q.x) * sx, (p.y - q.y) * sy);
      if (gap < min) {
        best = q;
        min = gap;
      }
    }
    return best;
  };
  const end = b?.find((q) => q.type === "ball" && q.id === ball.id);
  if (!end) return;
  const first = nearest(a, ball),
    last = nearest(b, end);
  const action = end.motion?.action;
  const linked =
    first &&
    last &&
    first.id === last.id &&
    first.type === last.type &&
    (!action || action === "carry");
  return {
    first,
    last,
    linked: !!linked,
    at(u: number): { x: number; y: number; altitude?: number } {
      const plain = trajectory(ball, end, u);
      if (
        d.tactics &&
        ball.parriedBy &&
        ball.motion?.action === "shot" &&
        end.motion?.action === "carry" &&
        !end.motion.curve &&
        end.motion.start === 0 &&
        end.motion.end === 100 &&
        u > 0 &&
        u < 1
      ) {
        // The generated half-second interval retains its bounce height in slow motion.
        const t = u < 0.7 ? u : u - 0.7;
        return {
          ...plain,
          altitude: 4.905 * 0.5 ** 2 * t * ((u < 0.7 ? 0.7 : 0.3) - t),
        };
      }
      if (action === "loft" && end.motion) {
        const { start, end: finish } = end.motion;
        const f = (u * 100 - start) / (finish - start);
        if (f > 0 && f < 1) {
          const duration = ((d.tempo ?? 1.4) * (finish - start)) / 100;
          return {
            ...plain,
            altitude: 4.905 * duration * duration * f * (1 - f),
          };
        }
      }
      if (!linked || !first || !last || u <= 0 || u >= 1) return plain;
      const runner = runAt(d, index, first, last, u);
      const dx = (last.x - first.x) * sx,
        dy = (last.y - first.y) * sy,
        length = Math.hypot(dx, dy);
      if (length < 0.15) return plain;
      const s = last.motion;
      const t = s
        ? Math.max(0, Math.min(1, (100 * u - s.start) / (s.end - s.start)))
        : u;
      const pulse =
        0.19 * Math.sin(Math.PI * t * Math.ceil(length / 1.45)) ** 2;
      const front = runAt(d, index, first, last, Math.min(1, u + 0.005));
      const vx = (front.x - runner.x) * sx,
        vy = (front.y - runner.y) * sy;
      const speed = Math.hypot(vx, vy);
      const lead = speed > 0 ? pulse / speed : 0;
      return {
        x: Math.max(
          0,
          Math.min(
            300,
            runner.x +
              (ball.x - first.x) * (1 - t) +
              (end.x - last.x) * t +
              (vx * lead) / sx,
          ),
        ),
        y: Math.max(
          0,
          Math.min(
            150,
            runner.y +
              (ball.y - first.y) * (1 - t) +
              (end.y - last.y) * t +
              (vy * lead) / sy,
          ),
        ),
      };
    },
  };
}
export function playback(d: Drill) {
  if (d.duel) return simulate(d.duel);
  const controls = d.frames.map(
    (frame, i) =>
      new Map(
        frame
          .filter((p) => p.type === "ball")
          .map((p) => [p.id, possession(d, i, p)]),
      ),
  );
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
  function at(progress: number): Piece[] {
    const t = Math.min(1, Math.max(progress, 0)) * steps;
    if (d.frames.length > 1) {
      const i = Math.min(Math.floor(t), steps - 1);
      const u = t - i;
      const next = d.frames[i + 1];
      return interpolate(d.frames[i], next, u).map((p) => {
        const start = d.frames[i].find((o) => o.id === p.id);
        if (!start) return p;
        const control = controls[i].get(p.id);
        if (control) return { ...p, ...control.at(u) };
        const target = next.find((o) => o.id === p.id);
        if (target && (p.type === "blue" || p.type === "red"))
          return { ...p, ...runAt(d, i, start, target, u) };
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
