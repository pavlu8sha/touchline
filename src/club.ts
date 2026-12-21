import { empty, type Drill, type Piece, type Plan } from "./data.ts";
// Original vector layouts for the six supplied session outlines.
// Positions describe one working group. Counts and field dimensions are editable pilot defaults.
type Layout = Partial<Record<Piece["type"], number[][]>>;
const pass: Layout = {
  blue: [
    [42, 75],
    [150, 24],
    [256, 75],
    [150, 126],
  ],
  pass: [
    [54, 69, 136, 29],
    [163, 29, 243, 69],
    [244, 82, 162, 120],
  ],
  run: [[46, 61, 123, 24]],
  ball: [[31, 84]],
};
const lane: Layout = {
  blue: [
    [50, 95],
    [145, 68],
    [230, 110],
    [86, 26],
  ],
  zone: [[36, 48, 255, 128]],
  pass: [
    [62, 91, 132, 72],
    [157, 62, 240, 24],
  ],
  run: [[100, 26, 233, 26]],
  ball: [[38, 98]],
};
const split: Layout = {
  blue: [
    [44, 75],
    [125, 26],
    [125, 125],
    [252, 75],
  ],
  red: [
    [158, 52],
    [158, 99],
  ],
  pass: [[57, 75, 238, 75]],
  ball: [[32, 85]],
};
const duel: Layout = {
  blue: [[84, 75]],
  red: [[155, 75]],
  cone: [
    [153, 20],
    [153, 130],
    [262, 75],
  ],
  dribble: [[96, 68, 141, 26]],
  run: [[165, 75, 236, 75]],
};
const three: Layout = {
  blue: [
    [55, 77],
    [108, 25],
    [233, 104],
  ],
  red: [
    [146, 48],
    [155, 101],
  ],
  pass: [[69, 78, 220, 101]],
  zone: [[15, 14, 34, 136]],
  ball: [[43, 82]],
};
const four: Layout = {
  ...three,
  blue: [...three.blue!, [93, 126]],
  red: [...three.red!, [208, 58]],
  goal: [[285, 75]],
};
const two: Layout = {
  blue: [
    [28, 76],
    [78, 24],
    [115, 122],
    [186, 26],
    [274, 78],
    [195, 122],
  ],
  red: [
    [65, 81],
    [108, 58],
    [201, 73],
    [235, 98],
  ],
  pass: [[92, 24, 173, 26]],
  zone: [
    [14, 10, 136, 139],
    [163, 10, 286, 139],
  ],
  ball: [[47, 76]],
  goal: [
    [8, 75],
    [292, 75],
  ],
};
const match: Layout = {
  blue: [
    [24, 75],
    [80, 35],
    [80, 115],
    [140, 55],
    [166, 105],
  ],
  red: [
    [276, 75],
    [225, 35],
    [225, 115],
    [165, 35],
    [134, 103],
  ],
  ball: [[150, 75]],
  goal: [
    [8, 75],
    [292, 75],
  ],
};
const layouts: Record<string, Layout> = {
  pass,
  split,
  lane,
  duel,
  three,
  four,
  two,
  match,
  triangle: {
    blue: [
      [48, 117],
      [148, 27],
      [248, 117],
    ],
    pass: [
      [60, 108, 138, 37],
      [158, 37, 237, 108],
      [235, 117, 61, 117],
    ],
  },
  overlap: {
    ...lane,
    zone: [],
    run: [
      [60, 106, 207, 129],
      [101, 26, 241, 26],
    ],
  },
  warm: { ...pass, run: [], dribble: [[164, 129, 238, 92]] },
  hand: {
    blue: match.blue!.slice(1),
    red: match.red!.slice(1),
    ball: [[68, 35]],
    pass: [[91, 35, 131, 52]],
  },
  neutral: {
    blue: [
      [118, 55],
      [177, 92],
    ],
    red: [
      [125, 96],
      [175, 50],
    ],
    cone: [
      [35, 25],
      [265, 25],
      [35, 125],
      [265, 125],
    ],
    ball: [[105, 55]],
    pass: [[112, 44, 66, 26]],
    zone: [[44, 23, 256, 127]],
  },
  lanes: {
    blue: [
      [40, 25],
      [41, 72],
      [40, 123],
      [258, 25],
      [260, 74],
      [258, 123],
      [150, 25],
      [152, 75],
      [150, 124],
    ],
    pass: [
      [53, 25, 136, 25],
      [165, 75, 247, 75],
      [54, 123, 137, 123],
    ],
    ball: [
      [27, 28],
      [138, 79],
      [27, 126],
    ],
  },
  parallel: {
    goal: [[8, 75], [292, 75]],
    ...two,
    ball: [
      [47, 76],
      [262, 77],
    ],
    pass: [
      [92, 24, 173, 26],
      [179, 122, 129, 122],
    ],
  },
};
// The four wide players are neutral support points in this exercise.
layouts.neutral.blue!.push([55, 26], [245, 26], [55, 124], [245, 124]);
const descriptions: Record<string, [string, string, string, string]> = {
  pass: [
    "Пас и смена места|Pass and move",
    "Согласовать силу паса и приём|Match weight and first touch",
    "Играйте по ромбу и переходите за передачей. Смените направление после серии.|Pass around the diamond and follow your pass. Reverse after each set.",
    "Куда направлен первый приём?|Where does the first touch go?",
  ],
  split: [
    "Рондо 4×2|4v2 rondo",
    "Увидеть коридор|Spot the opening",
    "Четвёрка сохраняет мяч. Очко за передачу между двумя защитниками партнёру. Меняйте пару в центре.|Keep possession. Score for splitting the two defenders with a completed pass. Rotate the pair.",
    "Когда открывается линия?|When does the lane open?",
  ],
  lane: [
    "Забегание во фланг|Wide overlap",
    "Отдать на ход|Lead the runner",
    "Начните с владения в выделенной зоне без отбора. Игрок ускоряется по флангу, партнёр выводит его передачей вперёд.|Keep possession in the zone without tackling. A wide player accelerates to receive a through ball.",
    "Кто начинает движение?|Who starts the move?",
  ],
  duel: [
    "Раскачай соперника|Unbalance the defender",
    "Вызвать реакцию|Draw a reaction",
    "Коснитесь боковой фишки за одно очко или дальней за два. После каждой попытки меняйте роли.|Touch a side cone for one point or the far cone for two. Swap after each try.",
    "Куда перенёс вес защитник?|Where did the defender shift?",
  ],
  triangle: [
    "Пас в треугольнике|Triangle passing",
    "Открыть корпус|Open the body",
    "Играйте по трём сторонам. Меняйте направление по сигналу и принимайте дальней ногой.|Circulate on three sides. Reverse on cue and receive with the far foot.",
    "Видишь следующий пас?|Can you see the next pass?",
  ],
  overlap: [
    "Быстрый пас и рывок|Quick pass and run",
    "Синхронизировать рывок|Time the run",
    "После короткого паса ускорьтесь за спину партнёра. Отдайте ответную передачу в свободное пространство.|Accelerate around the receiver after a short pass. Return into space.",
    "Можно сыграть раньше?|Can you release earlier?",
  ],
  three: [
    "Игра 3×2|3v2 game",
    "Разрезать линию|Split the line",
    "Тройка ищет передачу между соперниками. При отборе пара выводит мяч за отмеченную линию.|Split the defenders with a pass. On recovery carry over the marked line.",
    "Кто даёт глубину?|Who provides depth?",
  ],
  four: [
    "Атака 4×3|4v3 attack",
    "Продвинуться через центр|Play through the middle",
    "Четвёрка ищет проникающий пас. Тройка сужает пространство и после отбора ведёт мяч в выделенную зону.|Four look for a line-breaking pass. Three stay compact and counter into the marked zone.",
    "Где разрыв между защитниками?|Where is the gap?",
  ],
  warm: [
    "Разминка в движении|Dynamic warm-up",
    "Подготовиться к игре|Prepare to play",
    "Чередуйте ведение с коротким пасом и сменой позиции. Увеличивайте темп постепенно.|Alternate carrying, short passes and changing places. Build speed gradually.",
    "Видишь партнёра до паса?|Can you see your partner before passing?",
  ],
  hand: [
    "Ручной мяч 4×4|4v4 handball",
    "Общаться до передачи|Communicate before passing",
    "Перед броском назовите партнёра. Начните без отбора на 3 мин, добавьте нейтральных на 4 мин и сопротивление с воротами на 5 мин.|Call the receiver. Start unopposed for 3 min, add neutrals for 4 min and finish with opposition and goals for 5 min.",
    "Когда прозвучало имя?|When was the call?",
  ],
  neutral: [
    "Рондо с четырьмя нейтральными|Four neutral rondo",
    "Найти третьего|Find a third player",
    "В центре 2×2, четверо крайних синих играют за владеющих. По 5 мин на подсчёт передач, игру без возврата и чередование двух касаний с одним.|2v2 inside with four wide blue neutrals. Three 5 min rounds. Count passes, forbid returns, then alternate two touches and one.",
    "Где третья опора?|Where is the third option?",
  ],
  lanes: [
    "Три дорожки|Three channels",
    "Точный пас|Pass accurately",
    "В тройках сыграйте по 5 мин в одно и два касания. Регулярно меняйте центрального.|Work in threes. Play 5 min each with one then two touches. Rotate the middle player.",
    "Какая нога свободна?|Which foot is free?",
  ],
  two: [
    "Два рондо · один мяч|Two rondos · one ball",
    "Перевести через край|Switch via the flank",
    "В двух зонах 3×2. Переводят только крайние после 3, 5 или 8 передач. После перевода атакуйте дальние ворота, после отбора — ближние.|Play 3v2 in each area. Only wide players switch after 3, 5 or 8 passes. Attack the far goal after switching and the near goal on recovery.",
    "Когда пора перевести?|When is it time to switch?",
  ],
  parallel: [
    "Два рондо · два мяча|Two rondos · two balls",
    "Следить за второй зоной|Scan the other grid",
    "Две группы 3×2 владеют одновременно. По сигналу обменяйтесь мячами по разным сторонам и завершите атаку в малые ворота.|Two simultaneous 3v2 grids. Exchange balls on cue via opposite sides and finish in mini goals.",
    "Как развести траектории?|How can the paths stay apart?",
  ],
  match: [
    "Футбол 5×5|5v5 game",
    "Проверить перенос в игру|Check transfer into play",
    "Свободная игра с вратарями. Дайте игрокам решить эпизод самостоятельно. После серии обсудите один пример.|Play freely with keepers. Let players decide. Discuss one moment after each round.",
    "Что получилось без подсказки?|What worked unprompted?",
  ],
};
export function clubDrill(key: string, min: number): Drill {
  const layout = layouts[key],
    pieces: Piece[] = [];
  for (const [type, points] of Object.entries(layout))
    for (const [x, y, x2, y2] of points)
      pieces.push({
        type: type as Piece["type"],
        id: String(pieces.length),
        x,
        y,
        ...(x2 !== undefined ? { x2, y2 } : {}),
      });
  const [name, goal, rules, cue] = descriptions[key];
  return {
    id: "course-" + key,
    name,
    goal,
    rules,
    cue,
    min,
    level: 2,
    age: 9,
    topic: key === "match" ? 5 : key === "duel" ? 2 : 1,
    easy:
      key === "two"
        ? "Одна пара защитников на обе зоны|One defensive pair for both grids"
        : key === "neutral"
          ? "Нейтральные защищены от отбора|No tackling neutrals"
          : "Снизить давление|Reduce pressure",
    hard:
      key === "neutral"
        ? "Запретить пас между нейтральными|No passes between neutrals"
        : "Сократить время на решение|Reduce decision time",
    size: (layout.blue?.length || 0) + (layout.red?.length || 0),
    pitch: key === "match" ? "full" : key === "four" ? "half" : "blank",
    field: key === "match" ? "36 × 24" : key === "duel" ? "10 × 8" : "20 × 14",
    balls: layout.ball?.length || 1,
    goals: layout.goal?.length || 0,
    cones: layout.cone?.length || 0,
    bibs: layout.red?.length || 0,
    frames: [pieces],
  };
}
export const sessions = [
  {
    ref: "11.12",
    title: "Основы передачи|Passing basics",
    ids: ["pass", "split", "lane", "match"],
    mins: [8, 12, 12, 25],
  },
  {
    ref: "14.12",
    title: "Проникающий пас во фланг|Through ball out wide",
    ids: ["pass", "duel", "lane", "match"],
    mins: [8, 12, 15, 15],
  },
  {
    ref: "16.12",
    title: "Проникающий пас в игре|Breaking lines in play",
    ids: ["triangle", "overlap", "four", "match"],
    mins: [8, 12, 15, 15],
  },
  {
    ref: "18.12",
    title: "Передача в разрез|Split pass",
    ids: ["warm", "overlap", "three", "match"],
    mins: [8, 12, 15, 15],
  },
  {
    ref: "U10 · 01",
    title: "Игра через третьего|Third-player combinations",
    ids: ["hand", "neutral", "match"],
    mins: [12, 15, 28],
    ranges: ["10–12", "12–15", "25–30"],
  },
  {
    ref: "U10 · 02",
    title: "Переводы между зонами|Switching between grids",
    ids: ["lanes", "two", "parallel", "match"],
    mins: [10, 12, 15, 38],
    ranges: ["8–10", "10–12", "12–15", "35–40"],
  },
];
export function sample(i: number, t: (s: string) => string): Plan {
  const s = sessions[i];
  return {
    ...empty(),
    club: "FC KickStart",
    team: i < 4 ? "U9–12" : "U10",
    age: i < 4 ? 12 : 10,
    players: i < 4 ? 12 : 10,
    title: t(s.title),
    goal: t(descriptions[s.ids.at(-2)!][1]),
    time: s.mins.reduce((a, b) => a + b, 0),
    blocks: s.ids.map((id, j) => {
      const exercise = clubDrill(id, s.mins[j]);
      return {
        exercise,
        min: exercise.min,
        phase: t(
          j === 0
            ? "Активация|Activation"
            : id === "match"
              ? "Игра|Game"
              : "Основная часть|Practice",
        ),
        note: [
          s.ranges ? t("Ориентир |Range ") + s.ranges[j] + t(" мин|min") : "",
          (i < 4 ? 12 : 10) % exercise.size
            ? t(
                "Сменные игроки входят по кругу после серии.|Rotate extra players after each round.",
              )
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      };
    }),
  };
}
