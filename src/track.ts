import { z } from "zod";
/* Types only: data.ts reads this file through review.ts. */
import type { Drill } from "./data.ts";
import {
  emptyPitch,
  fit,
  full,
  pitch,
  place,
  ready,
  side,
  toDrill,
  type Fit,
  type Pitch,
} from "./calibration.ts";
import type { Point } from "./sketch.ts";

const unit = z.number().min(0).max(1);
export const track = z.object({
  id: z.string(),
  /* Player id in the team list; the name is never copied here. */
  player: z.string().optional(),
  color: z.int().min(0).max(3),
  /** Video second and the player's feet on the frame, in time order. */
  points: z.array(z.tuple([z.number().min(0).max(86400), unit, unit])).max(900),
  /* Where the pitch lines are. True for the whole track if the camera is still. */
  pitch: pitch.optional(),
});
export type Track = z.infer<typeof track>;
/** Two taps closer than this in time are the same moment, s. */
const same = 0.04;

export const begins = (k: Track) => k.points[0]?.[0] ?? 0;
export const ends = (k: Track) => k.points.at(-1)?.[0] ?? 0;
export const pointAt = (k: Track, time: number) =>
  k.points.find((p) => Math.abs(p[0] - time) < same);
/** Adds a point or corrects the one already set at this moment. */
export function setPoint(k: Track, time: number, at: Point): Track {
  const t = Math.round(time * 1000) / 1000,
    old = pointAt(k, t);
  if (!old && k.points.length >= 900) return k;
  return {
    ...k,
    points: [
      ...k.points.filter((p) => p !== old),
      [old?.[0] ?? t, at[0], at[1]] as Track["points"][number],
    ].sort((a, b) => a[0] - b[0]),
  };
}
export const dropPoint = (k: Track, time: number): Track => {
  const old = pointAt(k, time);
  return { ...k, points: k.points.filter((p) => p !== old) };
};
/** Place on the frame between the points; nothing before or after them. */
export function follow(k: Track, time: number): Point | undefined {
  const p = k.points,
    n = p.length;
  if (!n || time < p[0][0] - same || time > p[n - 1][0] + same)
    return undefined;
  if (n === 1 || time <= p[0][0]) return [p[0][1], p[0][2]];
  if (time >= p[n - 1][0]) return [p[n - 1][1], p[n - 1][2]];
  let i = 0;
  while (p[i + 1][0] <= time) i++;
  const [a, b] = [p[i], p[i + 1]],
    dt = b[0] - a[0],
    u = (time - a[0]) / dt;
  /* A curve through the points that never swings past them. */
  const slope = (l: number, r: number) =>
    l * r > 0 ? (2 * l * r) / (l + r) : 0;
  const axis = (c: 1 | 2) => {
    const v = (b[c] - a[c]) / dt,
      l = i ? (a[c] - p[i - 1][c]) / (a[0] - p[i - 1][0]) : v,
      r = i + 2 < n ? (p[i + 2][c] - b[c]) / (p[i + 2][0] - b[0]) : v,
      m0 = slope(l, v) * dt,
      m1 = slope(v, r) * dt;
    return (
      a[c] * (1 + 2 * u) * (1 - u) ** 2 +
      m0 * u * (1 - u) ** 2 +
      b[c] * u * u * (3 - 2 * u) +
      m1 * u * u * (u - 1)
    );
  };
  return [axis(1), axis(2)];
}

/** Faster than any footballer, m/s: a wrong tap, not a sprint. */
export const tooFast = 10.5;
export const usable = (p?: Pitch): Fit | undefined => {
  const f = fit(p ?? emptyPitch());
  return ready(f) && f.error <= 3 ? f : undefined;
};
/** Distance, m, and speeds, m/s. The top speed is held for a second or more,
    so a tap that is a little off does not turn into a sprint. */
export function measure(k: Track, f: Fit | undefined) {
  if (!f || k.points.length < 2) return undefined;
  const path = k.points.map(([t, x, y]) => ({ t, at: f.map([x, y]) }));
  if (path.some((p) => !p.at)) return undefined;
  const gap = (i: number, j: number) =>
    Math.hypot(
      path[i].at![0] - path[j].at![0],
      path[i].at![1] - path[j].at![1],
    );
  let metres = 0,
    top: number | undefined;
  for (let i = 1, from = 0; i < path.length; i++) {
    metres += gap(i - 1, i);
    while (from + 1 < i && path[i].t - path[from + 1].t >= 1 - 1e-6) from++;
    const dt = path[i].t - path[from].t;
    if (dt >= 1 - 1e-6) top = Math.max(top ?? 0, gap(from, i) / dt);
  }
  const seconds = ends(k) - begins(k);
  return { metres, seconds, average: metres / seconds, top };
}
/** Speed around a moment, m/s, over up to a second. */
export function speedAt(k: Track, f: Fit | undefined, time: number) {
  const from = Math.max(begins(k), time - 0.5),
    to = Math.min(ends(k), time + 0.5);
  if (!f || to - from < 0.5) return undefined;
  const a = follow(k, from),
    b = follow(k, to),
    p = a && f.map(a),
    q = b && f.map(b);
  return p && q
    ? Math.hypot(p[0] - q[0], p[1] - q[1]) / (to - from)
    : undefined;
}
export const kmh = (n: number) => n * 3.6;

/** Lines of the pitch as they should lie on the frame. If they slide off the
    real ones later in the clip, the camera has moved. */
export function ground(f: Fit) {
  const [L, W] = full,
    lines: Point[][] = [];
  const line = (n: number, at: (u: number) => [number, number]) => {
    let run: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const p = f.back(at(i / n));
      if (p && p.every((v) => v > -1 && v < 2)) run.push(p);
      else {
        if (run.length > 1) lines.push(run);
        run = [];
      }
    }
    if (run.length > 1) lines.push(run);
  };
  const chain = (...p: [number, number][]) =>
    p.slice(1).forEach((b, i) => {
      const a = p[i],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
      line(n, (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    });
  chain([0, 0], [L, 0], [L, W], [0, W], [0, 0]);
  chain([L / 2, 0], [L / 2, W]);
  for (const x of [(n: number) => n, (n: number) => L - n]) {
    chain([x(0), 13.84], [x(16.5), 13.84], [x(16.5), 54.16], [x(0), 54.16]);
    chain([x(0), 24.84], [x(5.5), 24.84], [x(5.5), 43.16], [x(0), 43.16]);
  }
  line(40, (u) => [
    L / 2 + 9.15 * Math.cos(2 * Math.PI * u),
    W / 2 + 9.15 * Math.sin(2 * Math.PI * u),
  ]);
  return lines;
}

/** The movement as an animated drawing: this player and everyone tracked at
    the same time. Nothing if the main player leaves the pitch. */
export function toMotion(
  main: Track,
  all: Track[],
  name: string,
): Drill | undefined {
  const from = begins(main),
    to = ends(main),
    n = Math.min(40, Math.max(1, Math.round(to - from)));
  if (to - from < 0.4) return undefined;
  const times = Array.from(
    { length: n + 1 },
    (_, i) => from + ((to - from) * i) / n,
  );
  const paths = [main, ...all.filter((k) => k.id !== main.id)].flatMap((k) => {
    const f = usable(k.pitch);
    if (!f || k.points.length < 2 || begins(k) >= to || ends(k) <= from)
      return [];
    const path = times.map((t) =>
      place(
        k.pitch!,
        f.map(follow(k, Math.min(ends(k), Math.max(begins(k), t)))!),
      ),
    );
    return path.some((p) => !p)
      ? []
      : [
          {
            id: k.id,
            type: side(k) as "red" | "blue",
            path: path as { x: number; y: number }[],
          },
        ];
  });
  if (paths[0]?.id !== main.id) return undefined;
  const frames = times.map((_, i) =>
    paths.map((p) => ({ id: p.id, type: p.type, ...p.path[i] })),
  );
  return {
    ...toDrill(frames[0], main.pitch!, name, ""),
    frames,
    tempo: Math.min(5, Math.max(0.4, (to - from) / n)),
  };
}
