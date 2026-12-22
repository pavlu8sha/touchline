import type { Drill, Piece } from "./data.ts";

type Point = [number, number];
type Sequence = Record<string, Point>;
type Card = Pick<
  Drill,
  | "name"
  | "topic"
  | "age"
  | "min"
  | "level"
  | "field"
  | "goal"
  | "rules"
  | "cue"
  | "easy"
  | "hard"
>;
const types = { a: "blue", r: "red", b: "ball", c: "cone", g: "goal" } as const;

// A beat only lists the pieces that move. Stable identities drive both renderers.
function example(
  key: string,
  card: Card,
  start: Sequence,
  ...beats: Sequence[]
): Drill {
  let state = start;
  const frames = [start, ...beats].map((beat) => {
    state = { ...state, ...beat };
    return Object.entries(state).map(([id, [x, y]]): Piece => ({
      id,
      type: types[id[0] as keyof typeof types],
      x,
      y,
    }));
  });
  const count = (kind: Piece["type"]) =>
    frames[0].filter((p) => p.type === kind).length;
  return {
    ...card,
    id: "fieldwork-" + key,
    frames,
    tempo: 1.1,
    pitch: "blank",
    size: count("blue") + count("red"),
    balls: count("ball"),
    bibs: count("red"),
    cones: count("cone"),
    goals: count("goal"),
  };
}

export const fieldwork: Drill[] = [
  example(
    "islands",
    {
      name: "Остров по сигналу|Island on cue",
      topic: 2,
      age: 6,
      min: 8,
      level: 1,
      field: "16 × 12",
      goal: "Поднять голову до следующего касания.|Look up before the next touch.",
      rules:
        "У каждого мяч. Веди свободно. По сигналу найди свободную фишку и останови мяч подошвой рядом. Меняй направление после каждой остановки.|One ball each. Dribble freely. On cue find a free cone and stop the ball beside it with your sole. Change direction after each stop.",
      cue: "Где свободный остров? Посмотри до поворота.|Which island is free? Look before turning.",
      easy: "Добавь две свободные фишки.|Add two spare cones.",
      hard: "Уходи от фишки другой ногой.|Leave with the other foot.",
    },
    {
      a1: [76, 90],
      b1: [85, 90],
      a2: [220, 66],
      b2: [210, 66],
      c1: [38, 32],
      c2: [254, 115],
      c3: [140, 24],
      c4: [148, 128],
    },
    { a1: [112, 65], b1: [120, 57], a2: [185, 86], b2: [178, 93] },
    { a1: [143, 44], b1: [143, 35], a2: [163, 114], b2: [156, 120] },
    { a1: [105, 38], b1: [95, 40], a2: [202, 110], b2: [211, 109] },
  ),
  example(
    "feint",
    {
      name: "Ложный шаг к фишке|Cone fake",
      topic: 2,
      age: 7,
      min: 12,
      level: 1,
      field: "10 × 8",
      goal: "Сместить защитника перед ускорением.|Shift the defender before accelerating.",
      rules:
        "Без мяча. Коснись боковой фишки за одно очко или дальней за два. Защитник пытается осалить. После каждой попытки поменяйтесь.|No ball. Touch a side cone for one point or the far cone for two. Defender tries to tag. Swap after every attempt.",
      cue: "Дождись переноса веса на ближнюю ногу.|Wait for the weight shift.",
      easy: "Защитник движется шагом.|Defender walks.",
      hard: "Добавь мяч. Останови его возле цели.|Add a ball and stop it by the target.",
    },
    {
      a1: [65, 75],
      r1: [152, 75],
      c1: [130, 16],
      c2: [130, 134],
      c3: [260, 75],
    },
    { a1: [106, 44], r1: [135, 52] },
    { a1: [138, 100], r1: [140, 72] },
    { a1: [212, 94], r1: [170, 95] },
    { a1: [250, 77], r1: [205, 83] },
  ),
  example(
    "follow",
    {
      name: "Пас со сменой вершины|Follow the triangle",
      topic: 1,
      age: 8,
      min: 8,
      level: 1,
      field: "12 × 12",
      goal: "Освободить точку для следующего игрока.|Vacate a station for the next player.",
      rules:
        "Двое на старте. Пас по треугольнику, бег за мячом снаружи. После круга поменяйте направление.|Two at the start. Pass around the triangle and follow outside. Reverse after a round.",
      cue: "Покажи дальнюю стопу до передачи.|Show the far foot before the pass.",
      easy: "Принимай с остановкой.|Stop before passing.",
      hard: "Играй в одно касание через вершину.|Play first time at the apex.",
    },
    {
      a1: [65, 110],
      a2: [149, 25],
      a3: [239, 111],
      a4: [37, 120],
      b1: [73, 103],
    },
    { b1: [143, 34], a1: [86, 72], a4: [65, 110] },
    { b1: [231, 103], a1: [149, 25], a2: [207, 65] },
    { b1: [75, 110], a2: [239, 111], a3: [149, 127] },
    { a3: [37, 120], b1: [143, 34], a4: [88, 70] },
  ),
  example(
    "break",
    {
      name: "4×2 с выходом после отбора|4v2 escape",
      topic: 4,
      age: 9,
      min: 12,
      level: 2,
      field: "16 × 14",
      goal: "Переключиться на атаку в момент перехвата.|Attack immediately on interception.",
      rules:
        "Четверо держат мяч. Двое после отбора выводят его через ворота из фишек справа. Потерявший перекрывает выход. После выхода меняйте пару.|Four keep possession. On recovery the pair escape through the cone gate on the right. The player losing the ball blocks the exit. Rotate after an escape.",
      cue: "Второй защитник, откройся за линией мяча сразу после отбора.|Second defender, get ahead of the ball on recovery.",
      easy: "Расширь выход.|Widen the gate.",
      hard: "Выйди за четыре секунды.|Escape in four seconds.",
    },
    {
      a1: [38, 75],
      a2: [136, 20],
      a3: [228, 42],
      a4: [147, 130],
      r1: [124, 75],
      r2: [185, 83],
      b1: [48, 71],
      c1: [260, 56],
      c2: [260, 109],
    },
    { b1: [129, 28], r1: [130, 55] },
    { b1: [141, 71], r1: [131, 71], r2: [211, 91], a2: [166, 33] },
    { b1: [220, 91], r2: [211, 91], a2: [201, 61], a3: [230, 68] },
    { b1: [282, 93], r2: [272, 93], a2: [238, 80] },
  ),
  example(
    "inside",
    {
      name: "7×3 через центр|7v3 through the middle",
      topic: 1,
      age: 10,
      min: 12,
      level: 3,
      field: "24 × 18",
      goal: "Выбрать момент для передачи внутрь.|Time the pass inside.",
      rules:
        "Шесть снаружи ищут седьмого в центре. Трое перехватывают и играют 3×1 против центрального до потери. Затем начните снова с края.|Six outside seek a seventh inside. On interception three play 3v1 against the middle player until loss. Restart outside.",
      cue: "Кто закрывает линию? Сдвинь его поперечным пасом.|Who screens the lane? Move them with a lateral pass.",
      easy: "Расширь квадрат.|Enlarge the area.",
      hard: "Центральный играет в касание.|Middle player plays first time.",
    },
    {
      a1: [28, 75],
      a2: [92, 20],
      a3: [207, 20],
      a4: [274, 75],
      a5: [207, 129],
      a6: [92, 129],
      a7: [160, 75],
      r1: [107, 75],
      r2: [189, 51],
      r3: [195, 97],
      b1: [37, 70],
    },
    { b1: [94, 30], r1: [115, 62] },
    { b1: [130, 53], r1: [123, 59], a7: [151, 66] },
    { b1: [191, 49], r2: [201, 49], a7: [148, 50] },
    { b1: [193, 98], a7: [179, 68], r1: [108, 80] },
  ),
  example(
    "channel",
    {
      name: "Передача в ход на фланг|Release the wide runner",
      topic: 1,
      age: 9,
      min: 15,
      level: 2,
      field: "25 × 18",
      goal: "Согласовать рывок и проникающий пас.|Synchronise the run and through ball.",
      rules:
        "Без сопротивления. После двух передач внутри прямоугольника крайний ускоряется. Выведи его пасом между фишками за дальнюю линию. Меняйте роли по кругу.|Unopposed. After two passes inside the box the wide player accelerates. Pass between the cones beyond the far line. Rotate roles.",
      cue: "Начни рывок, когда принимающий поднимает голову.|Go as the receiver looks up.",
      easy: "Начинай ближе к линии.|Start closer to the line.",
      hard: "Добавь защитника у выхода.|Add a defender at the exit.",
    },
    {
      a1: [57, 99],
      a2: [95, 62],
      a3: [143, 92],
      a4: [113, 22],
      b1: [63, 91],
      c1: [32, 44],
      c2: [32, 123],
      c3: [184, 44],
      c4: [184, 123],
    },
    { b1: [103, 69] },
    { b1: [150, 85], a4: [147, 22] },
    { b1: [191, 59], a4: [196, 24] },
    { b1: [251, 34], a4: [245, 25] },
  ),
  example(
    "counter",
    {
      name: "2×2 с разворотом атаки|2v2 reverse the attack",
      topic: 5,
      age: 10,
      min: 10,
      level: 2,
      field: "25 × 20",
      goal: "После отбора выбрать свободные ворота.|Find the open goal after recovery.",
      rules:
        "Синие атакуют большие ворота справа. После отбора красные сразу бьют в одни из двух малых слева. После гола поменяйте стороны.|Blue attack the large goal on the right. On recovery reds attack either small goal on the left. Switch sides after scoring.",
      cue: "До отбора проверь, какие ворота открыты.|Check the open target before the tackle.",
      easy: "Дай красным первое касание без давления.|Give reds a free first touch.",
      hard: "Тренер закрывает одни ворота в момент отбора.|Coach closes one goal on recovery.",
    },
    {
      a1: [96, 46],
      a2: [131, 114],
      r1: [173, 62],
      r2: [159, 98],
      b1: [106, 50],
      g1: [282, 75],
      g2: [18, 35],
      g3: [18, 114],
    },
    { a1: [145, 55], b1: [155, 60], r1: [164, 62], r2: [112, 89] },
    { b1: [102, 88], r2: [112, 89], a2: [128, 106] },
    { r2: [72, 98], b1: [61, 103], a2: [99, 108] },
    { b1: [18, 114], r2: [51, 100] },
  ),
  example(
    "finish",
    {
      name: "Два против одного с ударом|2v1 to finish",
      topic: 3,
      age: 7,
      min: 12,
      level: 1,
      field: "18 × 12",
      goal: "Выбрать между ударом и передачей.|Choose between shooting and passing.",
      rules:
        "Веди на защитника. Если он выходит, отдай мяч партнёру под удар. Если отступает, заверши сам. После удара поменяйте защитника.|Drive at the defender. If they step up, release the partner to shoot. If they drop, finish yourself. Rotate the defender.",
      cue: "Сохраняй ширину до решения игрока с мячом.|Stay wide until the carrier decides.",
      easy: "Защитник только закрывает линию паса.|Defender only blocks the pass.",
      hard: "Заверши в два касания после паса.|Finish within two touches after receiving.",
    },
    { a1: [59, 53], a2: [61, 111], r1: [208, 77], b1: [69, 54], g1: [279, 75] },
    { a1: [137, 55], b1: [147, 55], a2: [141, 112], r1: [170, 61] },
    { a2: [202, 107], b1: [211, 101], r1: [184, 78] },
    { b1: [278, 74], a2: [220, 104], r1: [205, 81] },
  ),
];
