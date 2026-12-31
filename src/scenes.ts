import { library } from "./program.ts";
import type { Drill, Piece } from "./data.ts";
/* Small pictures for the six themes, drawn with the same figures as drills. */
type Mark = [
  type: Piece["type"],
  x: number,
  y: number,
  x2?: number,
  y2?: number,
  bend?: number,
];
const scene = (name: string, marks: Mark[]): Drill => ({
  ...library[0],
  id: "scene-" + name,
  name,
  pitch: "blank",
  guides: undefined,
  frames: [
    marks.map(([type, x, y, x2, y2, bend], i) => ({
      id: String(i),
      type,
      x,
      y,
      ...(x2 === undefined ? {} : { x2, y2, bend }),
    })),
  ],
});
/** In the order of `topics`: all, passing, dribbling, finishing, defending, game. */
export const scenes = [
  scene("all", [
    ["blue", 125, 62],
    ["red", 175, 62],
    ["ball", 150, 75],
    ["cone", 125, 92],
    ["cone", 175, 92],
  ]),
  scene("pass", [
    ["blue", 118, 88],
    ["ball", 128, 82],
    ["blue", 182, 60],
    ["pass", 118, 88, 182, 60],
  ]),
  scene("dribble", [
    ["blue", 114, 75],
    ["cone", 136, 62],
    ["cone", 152, 88],
    ["cone", 168, 62],
    ["dribble", 114, 75, 190, 75],
  ]),
  scene("finish", [
    ["blue", 122, 86],
    ["ball", 133, 82],
    ["goal", 188, 70],
    ["pass", 122, 86, 180, 66],
  ]),
  scene("defend", [
    ["blue", 124, 72],
    ["ball", 136, 73],
    ["red", 176, 78],
    ["run", 176, 78, 146, 75],
  ]),
  scene("game", [
    ["blue", 122, 60],
    ["blue", 134, 92],
    ["red", 166, 58],
    ["red", 180, 90],
    ["ball", 150, 76],
  ]),
];
