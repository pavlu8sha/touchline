import { z } from "zod";
export const kinds = [
  "ring",
  "spot",
  "pass",
  "run",
  "link",
  "zone",
  "text",
] as const;
export type Kind = (typeof kinds)[number];
export const colors = ["#c2f857", "#ffffff", "#ff5a3c", "#4cc3ff"] as const;
const unit = z.number().min(0).max(1);
/** Points are fractions of the frame, so a drawing fits any screen size. */
export const shape = z.object({
  id: z.string(),
  kind: z.enum(kinds),
  points: z
    .array(z.tuple([unit, unit]))
    .min(1)
    .max(12),
  color: z
    .int()
    .min(0)
    .max(colors.length - 1),
  text: z.string().max(60).optional(),
});
export type Shape = z.infer<typeof shape>;
export type Point = [number, number];
/** Drawings use a frame 1000 units wide. */
export const width = 1000;
export const maxPoints = 12;

const clamp = (n: number) =>
  Math.round(Math.min(1, Math.max(0, n)) * 1e4) / 1e4;
export const point = (x: number, y: number): Point => [clamp(x), clamp(y)];
/** Moves a whole shape and stops at the frame edge without distorting it. */
export function shift(s: Shape, dx: number, dy: number): Shape {
  const limit = (d: number, axis: 0 | 1) => {
    const v = s.points.map((p) => p[axis]);
    return Math.min(1 - Math.max(...v), Math.max(-Math.min(...v), d));
  };
  const x = limit(dx, 0),
    y = limit(dy, 1);
  return { ...s, points: s.points.map((p) => point(p[0] + x, p[1] + y)) };
}
/** Ellipse on the grass: drag sets the size, a tap gives the default one. */
export function radius(s: Shape, height: number) {
  const [a, b] = s.points;
  const r = b ? Math.hypot((b[0] - a[0]) * width, (b[1] - a[1]) * height) : 0;
  return r > 14 ? r : s.kind === "spot" ? 70 : 42;
}
/** Line and head of an arrow. The line stops inside the head. */
export function arrow(a: Point, b: Point, height: number) {
  const x1 = a[0] * width,
    y1 = a[1] * height,
    x2 = b[0] * width,
    y2 = b[1] * height,
    k = Math.atan2(y2 - y1, x2 - x1),
    size = 24;
  const at = (d: number, w: number) =>
    [
      x2 - Math.cos(k) * d - Math.sin(k) * w,
      y2 - Math.sin(k) * d + Math.cos(k) * w,
    ]
      .map((n) => n.toFixed(1))
      .join(" ");
  return {
    line: `M${x1.toFixed(1)} ${y1.toFixed(1)}L${at(size * 0.7, 0)}`,
    head: `M${at(0, 0)}L${at(size, size * 0.5)}L${at(size, -size * 0.5)}Z`,
  };
}
/** The drawing reached while playing from one moment to the next.
    A jump along the timeline is not playback. */
export function reached<M extends { at: number; draw?: Shape[] }>(
  marks: M[],
  from: number,
  to: number,
) {
  if (to <= from || to - from > 1.5) return undefined;
  return marks
    .filter((m) => m.draw?.length && m.at > from && m.at <= to)
    .sort((a, b) => a.at - b.at)[0];
}
