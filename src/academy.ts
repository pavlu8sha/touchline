import type { Drill, Piece } from "./data.ts";
// Title, activity, blue/red players, lane to attack (0 left wing, 1 centre, 2 right wing).
type Task = [string, string, number, number, number];
const tasks: Task[][] = [
  [
    [
      "Стенка|Wall pass",
      "Передайте партнёру и ускорьтесь за спину защитника под обратный пас.|Pass to a partner and sprint behind the defender for the return.",
      2,
      1,
      0,
    ],
    [
      "Третий игрок|Third player",
      "Опорный играет в стенку, третий открывается под скидку между линиями.|Play into a pivot and find the third player between the lines with a layoff.",
      3,
      1,
      1,
    ],
    [
      "Разворот атаки|Switch play",
      "Стяните соперника к ближней бровке и найдите дальнего игрока через центр.|Draw pressure to one flank and switch via the centre.",
      4,
      2,
      2,
    ],
    [
      "Рондо с выходом|Escape rondo",
      "После трёх передач выведите одного игрока за лицевую линию пасом в ход.|After three passes release a runner beyond the end line.",
      4,
      1,
      0,
    ],
    [
      "Сквозной пас|Split the pair",
      "Разыграйте мяч поперёк и найдите момент для передачи между двумя защитниками.|Circulate across the pitch and split the two defenders.",
      3,
      2,
      1,
    ],
  ],
  [
    [
      "Финт у ворот|Gate feint",
      "Покажите движение к центру и уйдите за спину сопернику по краю.|Sell a move inside and beat the defender down the wing.",
      1,
      1,
      0,
    ],
    [
      "Смена темпа|Change of pace",
      "Замедлитесь перед защитником и ускорьтесь через дальнюю линию.|Slow before the defender and accelerate over the far line.",
      1,
      1,
      1,
    ],
    [
      "Уход от погони|Escape pursuit",
      "Защитник начинает рядом. Прикройте мяч корпусом и уйдите по диагонали.|Start level with a chaser. Shield the ball and escape diagonally.",
      1,
      1,
      2,
    ],
    [
      "Ложная стенка|Fake wall pass",
      "Партнёр предлагает стенку. Покажите пас и пройдите сами в свободную зону.|Use a teammate as a decoy, fake a pass and drive into space.",
      2,
      1,
      0,
    ],
    [
      "Слалом под давлением|Pressure slalom",
      "Обведите две фишки, затем пройдите защитника перед линией.|Weave past two cones and beat the defender before the line.",
      1,
      1,
      1,
    ],
  ],
  [
    [
      "Прострел|Low cross",
      "Доставьте мяч на фланг и замкните прострел в одно касание.|Release the winger and finish the low cross first time.",
      2,
      1,
      0,
    ],
    [
      "Разворот и удар|Turn and shoot",
      "Примите спиной к воротам, укройте мяч и пробейте после разворота.|Receive with back to goal, shield, turn and shoot.",
      2,
      1,
      1,
    ],
    [
      "Обратный пас|Cutback",
      "Пройдите к лицевой и откатите под удар набегающему игроку.|Drive to the byline and cut back for a late runner.",
      3,
      2,
      2,
    ],
    [
      "Подбор|Second ball",
      "После удара партнёр атакует отскок. Если мяч ушёл, тренер вводит второй.|Attack the rebound. The coach feeds another ball if it goes out.",
      2,
      1,
      1,
    ],
    [
      "Быстрый выход|Fast break",
      "Атакуйте ворота до возвращения второго защитника с фланга.|Finish before the second defender recovers from wide.",
      3,
      2,
      0,
    ],
  ],
  [
    [
      "Закрыть центр|Deny the middle",
      "Красный закрывает прямой путь и направляет игрока к бровке.|Red blocks the direct route and shows the attacker outside.",
      1,
      1,
      0,
    ],
    [
      "Страховка|Cover",
      "Первый встречает мяч, второй перекрывает передачу за спину.|First defender engages, second covers the through pass.",
      3,
      2,
      1,
    ],
    [
      "Ловушка у бровки|Wide trap",
      "При передаче на край вдвоём закройте выход из угла.|On a wide pass trap the receiver in the corner as a pair.",
      3,
      2,
      2,
    ],
    [
      "Сдвиг линии|Slide together",
      "Двигайтесь тройкой за мячом, не пропуская передач между собой.|Slide as a unit of three and deny passes between defenders.",
      4,
      3,
      1,
    ],
    [
      "Контрпрессинг|Counterpress",
      "После потери ближайший атакует мяч, остальные отрезают ближние варианты.|On loss the nearest player presses and others deny short options.",
      3,
      3,
      0,
    ],
  ],
  [
    [
      "Игра на линию|Line game",
      "Очко за остановку мяча за линией соперника. После очка начинает соперник.|Stop the ball beyond the opposing line for a point. Opponents restart.",
      2,
      2,
      1,
    ],
    [
      "Двое ворот|Two goals",
      "Атакуйте ворота соперника. После гола возобновите от своих ворот.|Attack the opposite goal and restart from your own after conceding.",
      3,
      3,
      1,
    ],
    [
      "Фланговый бонус|Wide bonus",
      "За вход в крайний коридор перед голом дайте дополнительное очко.|Award a bonus point for using a wide channel before scoring.",
      4,
      4,
      0,
    ],
    [
      "Капитан|Target player",
      "Один игрок каждой команды остаётся в дальней зоне. Очко за пас ему.|One player per team stays in the far zone. Score by finding them.",
      4,
      4,
      2,
    ],
    [
      "Быстрая смена|Rapid transition",
      "При выходе мяча тренер сразу вводит второй другой команде.|The coach immediately feeds a new ball to the opposite team on restarts.",
      5,
      5,
      1,
    ],
  ],
];
const variants = [
  [
    "Знакомство|Introduction",
    "Сначала пройдите эпизод шагом, затем играйте с сопротивлением.|Walk through first, then play live.",
  ],
  [
    "Зеркало|Mirror",
    "Меняйте сторону начала каждой атаки. Используйте обе ноги.|Alternate the starting flank and use both feet.",
  ],
  [
    "Отсчёт|Countdown",
    "До выхода к цели дайте атаке восемь секунд. Затем смените владение.|Give attackers eight seconds to reach the target, then switch possession.",
  ],
  [
    "Перехват|Interception",
    "После отбора верните мяч за стартовую линию за пять секунд ради бонуса.|After winning possession cross the starting line within five seconds for a bonus.",
  ],
  [
    "Сигнал|Signal",
    "Начинайте по цвету фишки, который показывает тренер. На второй цвет замрите и назовите свободную зону.|Start on one cone colour. On the other, freeze and identify free space.",
  ],
  [
    "Слабая нога|Weaker foot",
    "Первое касание после каждого ввода делайте менее удобной ногой.|Use the weaker foot for the first touch after each restart.",
  ],
  [
    "Ответная атака|Return attack",
    "После успешного эпизода сразу повторите в обратном направлении. Переставьте цель при необходимости.|Repeat a successful attack in reverse immediately. Move the target if needed.",
  ],
  [
    "Серия|Streak",
    "Выиграйте два эпизода подряд. После трёх попыток поменяйтесь ролями и сравните результат.|Win two actions in a row. Rotate after three tries and compare scores.",
  ],
];
const cues = [
  "Как открыть линию паса?|How can you open a passing lane?",
  "Когда ускориться?|When should you accelerate?",
  "Где свободный угол?|Which corner is open?",
  "Кто страхует?|Who provides cover?",
  "Где свободное пространство?|Where is the free space?",
];
function join(a: string, b: string, sep: string) {
  return a
    .split("|")
    .map((s, i) => s + sep + b.split("|")[i])
    .join("|");
}
function make(
  [name, rules, n, r, lane]: Task,
  k: number,
  i: number,
  v: number,
): Drill {
  const pieces: Piece[] = [];
  const add = (
    type: Piece["type"],
    x: number,
    y: number,
    x2?: number,
    y2?: number,
  ) => pieces.push({ id: String(pieces.length), type, x, y, x2, y2 });
  const y = [32, 75, 118][lane];
  const size = n + r;
  // Each row defines the initial attack and defence followed by the ball path.
  const diagrams: number[][][] = [
    [
      [45, 83, 130, 23],
      [132, 80],
      [57, 75, 119, 29, 142, 24, 236, 33],
      [55, 91, 237, 40],
    ],
    [
      [40, 100, 138, 33, 207, 116],
      [162, 72],
      [54, 93, 126, 40, 144, 44, 201, 104],
      [216, 108, 250, 77],
    ],
    [
      [44, 25, 80, 86, 140, 126, 228, 111],
      [102, 32, 157, 80],
      [54, 34, 75, 74, 93, 90, 216, 110],
    ],
    [
      [40, 82, 114, 20, 202, 70, 118, 130],
      [122, 78],
      [52, 73, 102, 28, 128, 22, 239, 33],
      [210, 61, 251, 36],
    ],
    [
      [46, 28, 46, 81, 235, 73],
      [141, 40, 147, 108],
      [46, 42, 46, 69, 60, 80, 222, 74],
    ],
    [
      [39, 91],
      [137, 78],
      [53, 92, 113, 102, 114, 102, 166, 35, 166, 35, 248, 28],
    ],
    [
      [41, 74],
      [138, 74],
      [55, 76, 125, 113, 125, 113, 183, 112, 183, 112, 248, 75],
    ],
    [
      [68, 48],
      [45, 41],
      [81, 55, 246, 118],
    ],
    [
      [43, 80, 128, 132],
      [147, 94],
      [55, 73, 148, 33, 148, 33, 247, 30],
      [137, 129, 223, 106],
    ],
    [
      [32, 74],
      [182, 72],
      [45, 72, 77, 41, 77, 41, 112, 112, 112, 112, 168, 40, 168, 40, 246, 75],
    ],
    [
      [66, 98, 156, 20],
      [198, 66],
      [77, 89, 146, 28, 169, 20, 244, 24, 243, 27, 244, 72, 254, 72, 286, 75],
      [78, 100, 230, 76],
    ],
    [
      [65, 103, 196, 83],
      [220, 69],
      [78, 101, 183, 85, 208, 91, 286, 80],
    ],
    [
      [43, 68, 160, 124, 123, 38],
      [168, 82, 226, 52],
      [
        54, 74, 149, 119, 173, 124, 266, 122, 265, 118, 208, 78, 214, 75, 283,
        73,
      ],
      [130, 45, 198, 73],
    ],
    [
      [120, 65, 197, 114],
      [211, 52],
      [133, 65, 285, 76],
      [203, 104, 252, 82],
    ],
    [
      [83, 75, 155, 27, 164, 123],
      [208, 79, 51, 23],
      [94, 67, 144, 34, 168, 31, 288, 74],
      [61, 30, 186, 42],
    ],
    [[55, 71], [134, 58], [], [122, 62, 80, 71]],
    [
      [51, 74, 152, 23, 146, 126],
      [121, 73, 195, 80],
      [],
      [110, 73, 72, 73, 185, 72, 160, 52],
    ],
    [
      [45, 70, 161, 129, 145, 24],
      [136, 90, 211, 99],
      [56, 76, 148, 123],
      [145, 97, 157, 115, 202, 106, 177, 122],
    ],
    [
      [49, 28, 46, 78, 47, 125, 229, 68],
      [148, 31, 148, 76, 148, 120],
      [47, 64, 49, 41],
      [149, 63, 149, 48, 149, 107, 149, 89],
    ],
    [
      [115, 75, 153, 25, 154, 122],
      [166, 74, 230, 24, 226, 121],
      [],
      [128, 74, 152, 74, 166, 24, 199, 25, 166, 122, 196, 121],
    ],
    [
      [53, 45, 99, 115],
      [171, 40, 195, 105],
      [62, 55, 92, 104],
      [112, 115, 246, 75],
    ],
    [
      [42, 75, 123, 29, 122, 122],
      [242, 78, 176, 38, 182, 117],
      [53, 69, 111, 36],
      [56, 80, 158, 86],
    ],
    [
      [45, 82, 118, 24, 115, 123, 204, 69],
      [148, 46, 164, 100, 230, 40, 239, 112],
      [56, 73, 107, 32, 130, 24, 245, 24],
    ],
    [
      [96, 37, 96, 108, 167, 74, 256, 117],
      [40, 81, 150, 24, 174, 121, 217, 69],
      [105, 45, 155, 69, 178, 80, 245, 112],
    ],
    [
      [37, 78, 88, 34, 87, 121, 151, 24, 153, 123],
      [262, 75, 212, 32, 213, 115, 144, 56, 145, 91],
      [49, 71, 77, 41, 101, 34, 138, 25],
    ],
  ];
  const [attack, defence, passes, runs = []] = diagrams[k * 5 + i];
  if (k === 4 && i === 0) add("zone", 240, 9, 286, 141);
  else if (k !== 2 && k !== 3 && !(k === 4 && [1, 4].includes(i)))
    add("zone", 232, y - 24, 282, y + 24);
  const line = (kind: Piece["type"], coords: number[], step: number) => {
    for (let j = 0; j < coords.length; j += step)
      add(
        kind,
        coords[j],
        coords[j + 1],
        step === 4 ? coords[j + 2] : undefined,
        step === 4 ? coords[j + 3] : undefined,
      );
  };
  line("blue", attack, 2);
  line("red", defence, 2);
  add("ball", passes[0] ?? attack[0] + 13, passes[1] ?? attack[1]);
  if (k === 1 && i === 4) {
    add("cone", 82, 62);
    add("cone", 110, 89);
  }
  if (k === 2 || (k === 4 && i !== 0 && i !== 3)) add("goal", 291, 75);
  if (k === 4 && i !== 0 && i !== 3) add("goal", 9, 75);
  if (v === 4) {
    add("cone", 29, 15);
    add("cone", 29, 135);
  }
  line(k === 1 ? "dribble" : "pass", passes, 4);
  line("run", runs, 4);
  if (v === 1)
    for (const item of pieces) {
      item.y = 150 - item.y;
      if (item.y2 !== undefined) item.y2 = 150 - item.y2;
    }
  const count = (type: string) => pieces.filter((p) => p.type === type).length;
  const [suffix, condition] = variants[v];
  return {
    id: "academy-v1-" + k + "-" + i + "-" + v,
    name: join(name, suffix, " · "),
    rules: join(rules, condition, " "),
    goal: name,
    cue: cues[k],
    topic: k + 1,
    age: v === 0 ? 8 : v < 4 ? 10 : 12,
    size,
    level: v === 0 ? 1 : v < 4 ? 2 : 3,
    min: [6, 8, 8, 10, 10, 12, 12, 15][v],
    field: size <= 3 ? "14 × 10" : size <= 6 ? "22 × 16" : "32 × 24",
    pitch: "blank",
    frames: [pieces],
    balls: (k === 2 && i === 3) || (k === 4 && i === 4) ? 2 : 1,
    cones: count("cone"),
    goals: count("goal"),
    bibs: r,
    easy: "Отодвиньте защиту на два шага|Move defenders two steps back",
    hard: "Сузьте площадку на два метра|Narrow the area by two metres",
  };
}
export const academy = variants.flatMap((_, v) =>
  tasks.flatMap((group, k) => group.map((task, i) => make(task, k, i, v))),
);

// A timed give-and-go for the introductory exercise. The defender follows
// the initial pass while the first attacker breaks behind on the outside.
function giveAndGo(drill: Drill) {
  const start = drill.frames[0];
  const positions = [
    [
      [104, 108],
      [130, 23],
      [123, 61],
      [118, 28],
    ],
    [
      [156, 95],
      [136, 25],
      [143, 70],
      [183, 39],
    ],
    [
      [207, 62],
      [156, 30],
      [179, 71],
      [222, 44],
    ],
    [
      [241, 35],
      [174, 37],
      [206, 62],
      [251, 34],
    ],
  ];
  return [
    start,
    ...positions.map((step) => {
      let i = 0;
      return start.map((p) => {
        if (!["red", "blue", "ball"].includes(p.type)) return p;
        const [x, y] = step[i++];
        return { ...p, x, y };
      });
    }),
  ];
}
academy[0].frames = giveAndGo(academy[0]);
