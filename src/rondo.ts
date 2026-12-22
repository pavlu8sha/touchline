import type { Drill, Piece } from "./data.ts";
// World metres. Each column is half a second. The defender closes the
// receiver while the third player opens a passing angle.
const paths = [
  [
    [-3, 2],
    [-3, 2],
    [-3.2, 1.65],
    [-3.5, 1],
    [-3.6, 0.2],
    [-3.5, -0.35],
    [-3.3, -0.45],
    [-3.3, -0.35],
    [-3.4, 0.15],
    [-3.3, 0.8],
    [-3.1, 1.5],
    [-3, 2],
    [-3, 2],
  ],
  [
    [2.5, 2],
    [2.9, 2.3],
    [3, 2.3],
    [3, 2.15],
    [3.35, 1.8],
    [3.55, 1],
    [3.65, 0.45],
    [3.55, 0.15],
    [3.4, -0.35],
    [3.15, -0.5],
    [3.2, -0.45],
    [3.3, 0.05],
    [3.25, 0.85],
  ],
  [
    [0, -3.2],
    [0.55, -3.3],
    [1.1, -3.3],
    [1.4, -3.1],
    [1.3, -3],
    [1, -3],
    [0.45, -3.4],
    [0, -3.5],
    [-0.3, -3.55],
    [0.25, -3.45],
    [0.65, -3.25],
    [1, -3],
    [1.3, -2.95],
  ],
  [
    [-0.8, 0.3],
    [-1.5, 1],
    [-0.15, 1.35],
    [1.4, 1],
    [1.2, -0.4],
    [0.75, -1.55],
    [-0.7, -1.15],
    [-1.86, -1.32],
    [-0.45, -0.65],
    [1.4, 1.02],
    [1.65, 1.03],
    [0.5, 1.15],
    [-1.25, 1.45],
  ],
];
const sequence = [0, 1, 2, 0, 1, 0];
export const rondo: Drill = {
  id: "rondo-3v1",
  name: "Рондо 3×1|Rondo 3v1",
  topic: 1,
  age: 18,
  min: 6,
  level: 2,
  field: "12 × 12",
  pitch: "blank",
  size: 4,
  balls: 1,
  bibs: 1,
  cones: 4,
  goals: 0,
  tempo: 0.5,
  goal: "Сохраняй два варианта паса.|Keep two passing options.",
  rules:
    "Три игрока сохраняют мяч в два касания. После отбора поменяйтесь ролями.|Keep possession in two touches. Swap after a tackle.",
  cue: "Проверь плечо, открой корпус и первым касанием уйди от давления.|Check your shoulder, open up and take the first touch away from pressure.",
  easy: "Увеличь квадрат.|Enlarge the square.",
  hard: "Играй в одно касание.|Play one touch.",
  frames: Array.from({ length: 13 }, (_, i) => {
    const point = (x: number, z: number) => ({
      x: 150 + (x * 280) / 12,
      y: 75 + (z * 132) / 12,
    });
    const players: Piece[] = paths.map((path, j) => ({
      id: String(j),
      type: j === 3 ? "red" : "blue",
      ...point(path[i][0], path[i][1]),
    }));
    const pass = i % 2 === 1 && i < 11;
    const owner = sequence[Math.min(5, Math.floor(i / 2))];
    const [x, z] = paths[owner][i];
    const dest =
      sequence[Math.max(0, Math.min(5, Math.floor(i / 2) + (pass ? 1 : -1)))];
    const [dx, dz] = paths[dest][i];
    const yaw = Math.atan2(-x, -z);
    const angle = dx === x && dz === z ? yaw : Math.atan2(dx - x, dz - z);
    const gap = 0.48;
    return [
      ...players,
      {
        id: "ball",
        type: "ball",
        ...point(x + gap * Math.sin(angle), z + gap * Math.cos(angle)),
        motion: {
          action: i > 0 && i <= 10 && i % 2 === 0 ? "pass" : "carry",
          start: 0,
          end: 100,
          curve: 0,
        },
      },
      ...[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => ({
          id: "cone" + a + b,
          type: "cone" as const,
          ...point(a * 5, b * 5),
        })),
      ),
    ];
  }),
};
