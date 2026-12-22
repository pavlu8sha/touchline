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
  if (key === "switch") {
    // Two low passes, diagonal loft, controlled run and a delayed finish.
    const actions = ["pass", "pass", "loft", "carry", "shot"] as const;
    actions.forEach((action, i) => {
      const ball = frames[i + 1].find((p) => p.type === "ball")!;
      ball.motion = {
        action,
        start: [0, 15, 10, 0, 30][i],
        end: 100,
        curve: 0,
      };
    });
  }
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
  example(
    "houses",
    {
      name: "Пройди через домики|Through the gates",
      topic: 2,
      age: 7,
      level: 1,
      field: "15 × 10",
      min: 12,
      goal: "Посмотреть вперёд до касания.|Look up before touching the ball.",
      rules:
        "Проведи мяч через обе пары фишек. После первых ворот смени направление. Следующий стартует, когда первые ворота свободны.|Dribble through both gates. Turn after the first gate. Next player starts when the first gate clears.",
      cue: "Куда направишь первое касание после ворот?|Where will your first touch after the gate go?",
      easy: "Раздвинь фишки.|Widen the gates.",
      hard: "Смени ногу в воротах.|Switch feet at each gate.",
    },
    {
      a1: [32, 99],
      b1: [43, 99],
      c1: [96, 77],
      c2: [96, 126],
      c3: [202, 24],
      c4: [202, 66],
    },
    { a1: [96, 99], b1: [107, 99] },
    { a1: [141, 67], b1: [151, 61] },
    { a1: [202, 44], b1: [212, 44] },
    { a1: [253, 42], b1: [264, 42] },
  ),
  example(
    "choice",
    {
      name: "1×1 в двое ворот|1v1 with two targets",
      topic: 2,
      age: 7,
      level: 1,
      field: "14 × 10",
      min: 12,
      goal: "Видеть свободные ворота.|See the open goal.",
      rules:
        "Атакуй любые ворота. Защитник перекрывает ближние. После удара поменяйтесь.|Attack either goal. Defender blocks the near one. Swap after shooting.",
      cue: "Покажи удар и смени направление.|Sell the shot and change direction.",
      easy: "Отодвинь защитника.|Move the defender back.",
      hard: "Забей за пять секунд.|Score in five seconds.",
    },
    {
      a1: [55, 80],
      b1: [66, 78],
      r1: [176, 70],
      g1: [278, 33],
      g2: [278, 116],
    },
    { a1: [118, 45], b1: [130, 42], r1: [163, 46] },
    { a1: [164, 99], b1: [176, 105], r1: [178, 72] },
    { a1: [217, 109], b1: [229, 111], r1: [198, 90] },
    { b1: [278, 116] },
  ),
  example(
    "shield",
    {
      name: "1×1 под давлением сзади|1v1 with a chasing defender",
      topic: 2,
      age: 7,
      level: 2,
      field: "14 × 10",
      min: 12,
      goal: "Укрыть мяч корпусом.|Shield the ball.",
      rules:
        "Защитник стартует за спиной. Уведи мяч дальней ногой и пробей. После отбора смени роли.|Defender starts behind. Escape with the far foot and shoot. Swap roles on recovery.",
      cue: "Держи корпус между мячом и соперником.|Keep your body between ball and defender.",
      easy: "Дай фору два шага.|Give a two-step lead.",
      hard: "Стартуй спиной к воротам.|Start facing away from goal.",
    },
    { a1: [84, 72], r1: [59, 78], b1: [94, 69], g1: [280, 75] },
    { a1: [127, 64], r1: [114, 78], b1: [137, 57] },
    { a1: [181, 42], r1: [160, 58], b1: [192, 42] },
    { a1: [222, 53], r1: [196, 64], b1: [234, 55] },
    { b1: [280, 77] },
  ),
  example(
    "overlap",
    {
      name: "Забегание за партнёра|Overlap",
      topic: 1,
      age: 9,
      level: 2,
      field: "20 × 14",
      min: 12,
      goal: "Создать ширину после паса.|Create width after passing.",
      rules:
        "Отдай внутрь и обеги партнёра снаружи. Партнёр возвращает мяч в ход. Смените фланг.|Pass inside and overlap outside. Partner returns into space. Switch sides.",
      cue: "Начни ускорение сразу после паса.|Accelerate on release.",
      easy: "Дай принимающему три касания.|Allow three touches.",
      hard: "Верни в касание.|Return first time.",
    },
    { a1: [47, 61], b1: [57, 63], a2: [140, 86] },
    { a1: [87, 35], b1: [131, 82] },
    { a1: [146, 24], a2: [158, 80], b1: [167, 75] },
    { a1: [207, 30], b1: [215, 53] },
    { a1: [255, 40], b1: [266, 41] },
  ),
  example(
    "lead",
    {
      name: "Передача на ход|Lead pass",
      topic: 1,
      age: 9,
      level: 1,
      field: "18 × 12",
      min: 12,
      goal: "Направить пас перед бегущим игроком.|Lead a moving receiver.",
      rules:
        "Партнёр стартует вдоль линии. Передай через ворота из фишек под его следующий шаг и откройся для ответа.|Runner goes along the line. Pass through the gate into stride and offer a return.",
      cue: "Может ли партнёр принять без остановки?|Can the receiver keep running?",
      easy: "Начни с шага.|Begin at walking speed.",
      hard: "Верни слабой ногой.|Return with the weaker foot.",
    },
    {
      a1: [60, 109],
      b1: [72, 104],
      a2: [65, 29],
      c1: [141, 52],
      c2: [141, 98],
    },
    { a2: [118, 29] },
    { a2: [169, 29], b1: [148, 70], a1: [100, 106] },
    { a2: [220, 29], b1: [230, 37], a1: [161, 104] },
    { a2: [251, 37], b1: [206, 89], a1: [197, 97] },
  ),
  example(
    "exit",
    {
      name: "Выход от ворот|Build from the back",
      topic: 1,
      age: 9,
      level: 2,
      field: "25 × 18",
      min: 12,
      goal: "Пройти первую линию давления.|Beat the first press.",
      rules:
        "От ворот разыграйте 3×1. Выманите соперника и примите мяч за линией фишек. После перехвата защитник бьёт по воротам.|Build 3v1 from goal. Draw the press and receive beyond the cones. Defender shoots on recovery.",
      cue: "Открой корпус до приёма.|Open up before receiving.",
      easy: "Защитник начинает в центре.|Defender starts centrally.",
      hard: "Добавь второго защитника.|Add another defender.",
    },
    {
      g1: [18, 75],
      a1: [46, 75],
      b1: [54, 72],
      a2: [106, 29],
      a3: [140, 119],
      r1: [154, 74],
      c1: [207, 15],
      c2: [207, 135],
    },
    { b1: [102, 36], r1: [131, 55], a3: [164, 119] },
    { b1: [62, 74], a1: [53, 81], r1: [108, 46], a3: [193, 116] },
    { b1: [150, 98], r1: [129, 82], a3: [226, 111] },
    { b1: [248, 111], a3: [258, 109] },
  ),
  example(
    "switch",
    {
      name: "4×2 с переводом и ударом|4v2 switch and finish",
      topic: 3,
      age: 10,
      level: 3,
      field: "28 × 18",
      min: 12,
      goal: "Перевести мяч за спину давления.|Switch beyond pressure.",
      rules:
        "Четверо держат мяч против двоих. Стяните защитников к краю, переведите низом на дальнего игрока и завершите атаку.|Four keep against two. Draw both wide, switch along the ground and finish.",
      cue: "Кто готов принять на слабом фланге?|Who is free on the weak side?",
      easy: "Разреши свободный приём.|Allow a free first touch.",
      hard: "Удар вторым касанием.|Shoot on the second touch.",
    },
    {
      a1: [36, 55],
      b1: [41, 54],
      a2: [109, 22],
      a3: [168, 45],
      a4: [143, 123],
      r1: [98, 66],
      r2: [143, 73],
      g1: [280, 75],
    },
    { b1: [106, 26], r1: [87, 42], r2: [137, 59] },
    { b1: [164, 43], r1: [119, 33], r2: [147, 55], a4: [166, 120] },
    { b1: [192, 116], a4: [190, 120], r2: [161, 84] },
    { a4: [224, 106], b1: [229, 104], r2: [190, 101] },
    { b1: [280, 77] },
  ),
  example(
    "pairs",
    {
      name: "Пас и смена мест|Pass and exchange",
      topic: 1,
      age: 13,
      level: 1,
      field: "14 × 10",
      min: 12,
      goal: "Синхронизировать приём и смену позиции.|Coordinate reception and rotation.",
      rules:
        "В парах на расстоянии 10–12 м. После паса бегите по разным сторонам от линии передачи. Получатель ведёт мяч на противоположный край и начинает следующий цикл.|Pairs 10–12 m apart. After passing use opposite sides of the lane. Receiver carries across and starts the next round.",
      cue: "Направь первое касание в свободную сторону.|Take the first touch into space.",
      easy: "Сократи дистанцию.|Shorten the pass.",
      hard: "Работай другой ногой.|Use the other foot.",
    },
    { a1: [37, 75], b1: [48, 75], a2: [263, 75] },
    { a1: [81, 43], b1: [251, 75] },
    { a1: [147, 38], a2: [196, 104], b1: [185, 104] },
    { a1: [215, 48], a2: [122, 106], b1: [111, 106] },
    { a1: [263, 75], a2: [37, 75], b1: [48, 75] },
  ),
];
