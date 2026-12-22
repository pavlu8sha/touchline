import { type Piece, uid } from "./data.ts";
export function mirror(frame: Piece[], horizontal: boolean): Piece[] {
  return frame.map((p) => ({
    ...p,
    ...(p.motion ? { motion: { ...p.motion, curve: -p.motion.curve } } : {}),
    x: horizontal ? 300 - p.x : p.x,
    y: horizontal ? p.y : 150 - p.y,
    x2: p.x2 === undefined ? undefined : horizontal ? 300 - p.x2 : p.x2,
    y2: p.y2 === undefined ? undefined : horizontal ? p.y2 : 150 - p.y2,
    bend: p.bend === undefined ? undefined : -p.bend,
    ...(p.look === undefined
      ? {}
      : { look: ((horizontal ? 180 : 360) - p.look + 360) % 360 }),
  }));
}
export function formation(lines: string, side: "blue" | "red"): Piece[] {
  const ranks = [1, ...lines.split("-").map(Number)];
  return ranks.flatMap((n, i) =>
    Array.from({ length: n }, (_, j) => ({
      type: side,
      id: uid(),
      x:
        side === "blue"
          ? 12 + (i * 122) / (ranks.length - 1)
          : 288 - (i * 122) / (ranks.length - 1),
      y: (150 * (j + 1)) / (n + 1),
    })),
  );
}
