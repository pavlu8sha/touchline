import { z } from "zod";
/* Types only: data.ts reads this file through review.ts. */
import type { Drill, Piece } from "./data.ts";
import type { Point, Shape } from "./sketch.ts";

/** Marked places on a pitch, in metres of a 105 × 68 one. Other sizes scale. */
export const full = [105, 68] as const;
const [L, W] = full,
  box = 16.5,
  boxTop = 13.84,
  small = 5.5,
  smallTop = 24.84;
export const spots: [string, number, number][] = [
  ["Угол слева вверху|Top left corner", 0, 0],
  ["Угол слева внизу|Bottom left corner", 0, W],
  ["Угол справа вверху|Top right corner", L, 0],
  ["Угол справа внизу|Bottom right corner", L, W],
  ["Средняя линия вверху|Halfway line, top", L / 2, 0],
  ["Средняя линия внизу|Halfway line, bottom", L / 2, W],
  ["Центр поля|Centre spot", L / 2, W / 2],
  ["Центральный круг вверху|Centre circle, top", L / 2, W / 2 - 9.15],
  ["Центральный круг внизу|Centre circle, bottom", L / 2, W / 2 + 9.15],
  ...[0, 1].flatMap((right): [string, number, number][] => {
    const x = (n: number) => (right ? L - n : n),
      ru = right ? "правая" : "левая",
      en = right ? "Right" : "Left";
    const at = (a: string, b: string, n: number, y: number) =>
      [`${a}, ${ru}|${en} ${b}`, x(n), y] as [string, number, number];
    return [
      at("Штрафная у ворот вверху", "box, goal line, top", 0, boxTop),
      at("Штрафная у ворот внизу", "box, goal line, bottom", 0, W - boxTop),
      at("Угол штрафной вверху", "box corner, top", box, boxTop),
      at("Угол штрафной внизу", "box corner, bottom", box, W - boxTop),
      at("Вратарская вверху", "goal area, top", small, smallTop),
      at("Вратарская внизу", "goal area, bottom", small, W - smallTop),
      at("Точка пенальти", "penalty spot", 11, W / 2),
    ];
  }),
];
const unit = z.number().min(0).max(1);
/** Where known places of the pitch are on the frame, and the pitch size, m. */
export const pitch = z.object({
  length: z.number().min(15).max(130),
  width: z.number().min(10).max(100),
  points: z
    .array(
      z.object({
        spot: z
          .int()
          .min(0)
          .max(spots.length - 1),
        at: z.tuple([unit, unit]),
      }),
    )
    .max(spots.length),
});
export type Pitch = z.infer<typeof pitch>;
export const emptyPitch = (): Pitch => ({
  length: L,
  width: W,
  points: [],
});

function solve(m: number[][]) {
  const n = m.length;
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let j = i + 1; j < n; j++)
      if (Math.abs(m[j][i]) > Math.abs(m[best][i])) best = j;
    if (Math.abs(m[best][i]) < 1e-10) return undefined;
    [m[i], m[best]] = [m[best], m[i]];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const k = m[j][i] / m[i][i];
      for (let c = i; c <= n; c++) m[j][c] -= k * m[i][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}
const area = (a: Point, b: Point, c: Point) =>
  Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
/** Four of the points, no three of them close to one line. */
function spread(p: Point[]) {
  const n = p.length,
    ok = (a: number, b: number, c: number) => area(p[a], p[b], p[c]) > 0.001;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        if (ok(a, b, c))
          for (let d = c + 1; d < n; d++)
            if (ok(a, b, d) && ok(a, c, d) && ok(b, c, d)) return true;
  return false;
}
export type Fit = {
  /** Place on the pitch in metres, or nothing above the horizon. */
  map: (at: Point) => [number, number] | undefined;
  /** The other way: a place in metres of a 105 × 68 pitch, on the frame. */
  back: (at: [number, number]) => Point | undefined;
  /** Largest miss among the reference points, m. */
  error: number;
};
/** Perspective from the frame to the ground, least squares over all points. */
export function fit(p: Pitch): Fit | "few" | "line" | "mixed" {
  if (p.points.length < 4) return "few";
  const from = p.points.map((q) => q.at as Point),
    to = p.points.map(
      (q): Point => [spots[q.spot][1] / L, spots[q.spot][2] / W],
    );
  if (!spread(from) || !spread(to)) return "line";
  const rows = from.flatMap(([x, y], i) => {
    const [u, v] = to[i];
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ];
  });
  const normal = Array.from({ length: 8 }, (_, i) =>
    Array.from({ length: 9 }, (_, j) =>
      rows.reduce((sum, r) => sum + r[i] * r[j], 0),
    ),
  );
  const h = solve(normal);
  if (!h || h.some((n) => !Number.isFinite(n))) return "line";
  const depth = ([x, y]: Point) => h[6] * x + h[7] * y + 1,
    side = Math.sign(depth(from[0]));
  if (from.some((q) => depth(q) * side <= 1e-6)) return "mixed";
  /* A camera above the ground never sees the pitch mirrored. */
  const det =
    h[0] * (h[4] - h[5] * h[7]) -
    h[1] * (h[3] - h[5] * h[6]) +
    h[2] * (h[3] * h[7] - h[4] * h[6]);
  if (det * side <= 0) return "mixed";
  const map = (at: Point): [number, number] | undefined => {
    const w = depth(at);
    if (w * side <= 1e-6) return undefined;
    return [
      ((h[0] * at[0] + h[1] * at[1] + h[2]) / w) * p.length,
      ((h[3] * at[0] + h[4] * at[1] + h[5]) / w) * p.width,
    ];
  };
  const error = Math.max(
    ...from.map((q, i) => {
      const [x, y] = map(q)!;
      return Math.hypot(x - to[i][0] * p.length, y - to[i][1] * p.width);
    }),
  );
  /* The inverse up to a factor, which the division takes away. */
  const inv = [
    [h[4] - h[5] * h[7], h[2] * h[7] - h[1], h[1] * h[5] - h[2] * h[4]],
    [h[5] * h[6] - h[3], h[0] - h[2] * h[6], h[2] * h[3] - h[0] * h[5]],
    [
      h[3] * h[7] - h[4] * h[6],
      h[1] * h[6] - h[0] * h[7],
      h[0] * h[4] - h[1] * h[3],
    ],
  ];
  const back = (at: [number, number]): Point | undefined => {
    const [x, y, w] = inv.map(
      (r) => (r[0] * at[0]) / L + (r[1] * at[1]) / W + r[2],
    );
    if (Math.abs(w) < 1e-12) return undefined;
    const q: Point = [x / w, y / w];
    return depth(q) * side > 1e-6 ? q : undefined;
  };
  return { map, back, error };
}
export const ready = (f: ReturnType<typeof fit>): f is Fit =>
  typeof f !== "string";
/** Metres between two places on the frame. */
export function distance(f: Fit, a: Point, b: Point) {
  const p = f.map(a),
    q = f.map(b);
  return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : undefined;
}

/* The board draws its lines a little off scale, so go line by line. */
const along = [
  [0, 10],
  [small, 25],
  [box, 48],
  [L / 2, 150],
  [L - box, 252],
  [L - small, 275],
  [L, 290],
];
const across = [
  [0, 9],
  [boxTop, 37],
  [smallTop, 56],
  [W - smallTop, 94],
  [W - boxTop, 113],
  [W, 141],
];
function step(table: number[][], n: number) {
  let i = 1;
  while (i < table.length - 1 && n > table[i][0]) i++;
  const [a, b] = [table[i - 1], table[i]];
  return a[1] + ((n - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
}
/** Metres to board units; nothing for places well outside the pitch. */
export function place(p: Pitch, at?: [number, number]) {
  if (!at) return undefined;
  const x = (at[0] / p.length) * L,
    y = (at[1] / p.width) * W;
  if (x < -5 || x > L + 5 || y < -5 || y > W + 5) return undefined;
  const keep = (n: number, max: number) =>
    Math.round(Math.min(max - 6, Math.max(6, n)));
  return { x: keep(step(along, x), 300), y: keep(step(across, y), 150) };
}
/** Red marks are opponents, any other colour is the coach's team. */
export const side = (s: Pick<Shape, "color">) =>
  s.color === 2 ? "red" : "blue";
export const isPlayer = (s: Shape) => s.kind === "ring" || s.kind === "spot";
/** Players, arrows and zones of a drawing on the tactical board. */
export function toBoard(shapes: Shape[], p: Pitch, f: Fit) {
  const pieces: Piece[] = [];
  let lost = 0;
  for (const s of shapes) {
    if (s.kind === "text" || s.kind === "link") continue;
    const q = (isPlayer(s) ? s.points.slice(0, 1) : s.points).map((at) =>
      place(p, f.map(at)),
    );
    if (q.some((v) => !v)) {
      lost++;
      continue;
    }
    const v = q as { x: number; y: number }[];
    if (isPlayer(s))
      pieces.push({ id: crypto.randomUUID(), type: side(s), ...v[0] });
    else if (s.kind === "zone") {
      const x = v.map((n) => n.x),
        y = v.map((n) => n.y);
      pieces.push({
        id: crypto.randomUUID(),
        type: "zone",
        x: Math.min(...x),
        y: Math.min(...y),
        x2: Math.max(...x),
        y2: Math.max(...y),
      });
    } else if (v[1] && (s.kind === "pass" || s.kind === "run"))
      pieces.push({
        id: crypto.randomUUID(),
        type: s.kind,
        ...v[0],
        x2: v[1].x,
        y2: v[1].y,
      });
  }
  return { pieces, lost };
}
export function toDrill(
  pieces: Piece[],
  p: Pitch,
  name: string,
  rules: string,
): Drill {
  const count = (type: Piece["type"]) =>
    pieces.filter((x) => x.type === type).length;
  return {
    id: crypto.randomUUID(),
    name,
    goal: "",
    rules,
    cue: "",
    easy: "",
    hard: "",
    topic: 5,
    age: 12,
    level: 2,
    size: Math.max(1, count("blue") + count("red")),
    min: 12,
    pitch: "full",
    field: `${p.length} × ${p.width}`,
    frames: [pieces],
    balls: 1,
    bibs: count("red"),
    cones: 0,
    goals: 2,
  };
}
