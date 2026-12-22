import { base, empty, type Drill, type Plan } from "./data.ts";
import { kids } from "./kids.ts";
export const paths = [
  [
    "U5–U7",
    "Движение и выбор|Movement and choice",
    "Мяч и пространство|Ball and space",
    "Соперник рядом|Nearby defender",
    "Ведение и удар|Dribble and shoot",
    "В какой момент поменял направление?|When did you change direction?",
  ],
  [
    "U8–U9",
    "Партнёр и пространство|Support and space",
    "Дриблинг и дуэли|Dribbling and duels",
    "Приём и взаимодействие|Receiving and support",
    "Завершение|Finishing",
    "Где ты снова предложил себя после паса?|Where did you offer support after passing?",
  ],
  [
    "U10–U12",
    "Принципы игры|Principles of play",
    "Структура и продвижение|Shape and progression",
    "Численное преимущество|Overloads",
    "Оборона и переходы|Defence and transitions",
    "Кто страховал после потери?|Who provided cover after losing possession?",
  ],
];
export const phases = [
  "Знакомство|Explore",
  "Под давлением|Pressure",
  "Проверка в игре|Transfer to play",
];
export const extensions: Drill[] = [
  {
    ...base[2],
    id: "overload",
    age: 8,
    name: "Двое против одного|Two against one",
    goal: "Решить, когда идти самому и когда отдать пас|Choose when to pass or carry",
    rules:
      "Два атакующих идут на ворота из фишек. Если защитник перекрыл пас, ведите мяч сами. При отборе защитник возвращается с мячом к старту. Меняйтесь по кругу.|Two attack a cone goal. Carry if the passing lane is blocked. On recovery the defender carries to the starting line. Rotate roles.",
    cue: "На кого вышел защитник?|Who did the defender press?",
    easy: "Защитник стартует позже|Delay the defender",
    hard: "Сузить поле|Narrow the pitch",
  },
  {
    ...base[1],
    id: "islands",
    age: 5,
    name: "Острова|Islands",
    goal: "Найти свободное пространство|Find open space",
    rules:
      "Ведущий меняет направление, партнёр следует с мячом. Остановите мяч у свободной пары фишек и обменяйтесь ролями.|Leader changes direction. Follow with the ball. Stop at a free gate and swap roles.",
    cue: "Какой остров свободен?|Which island is free?",
    easy: "Пешком|Walk",
    hard: "Ведущий меняет темп|Leader changes pace",
  },
  {
    ...base[3],
    id: "pairs",
    age: 5,
    name: "Два на два|Two against two",
    goal: "Выбрать путь к линии|Choose a route to the line",
    rules:
      "Очко за ведение за дальнюю линию. Играйте короткими сериями, давайте отдых. Начните с защиты шагом.|Dribble over the far line to score. Use short rounds with rest. Start with walking defenders.",
    cue: "Где есть место?|Where is there space?",
    easy: "Шире поле|Widen the field",
    hard: "Свободная защита|Live defending",
  },
  {
    ...base[2],
    id: "target",
    age: 7,
    name: "Свободный удар|Open shot",
    goal: "Выбрать момент для удара|Time the shot",
    rules:
      "Передача на партнёра, ответный пас под удар. Защитник может перехватить только второй пас. После попытки смена ролей.|Pass and get the ball back for a shot. Defender can intercept only the return pass. Rotate after each attempt.",
    cue: "Когда ворота открыты?|When is the goal open?",
  },
  {
    ...base[4],
    id: "recover",
    name: "Пять секунд|Five seconds",
    goal: "Вернуть мяч после потери|Regain after losing possession",
    rules:
      "Четверо держат мяч. После потери попробуйте вернуть его за пять секунд. Если не удалось, смените пару внутри.|Four keep possession. Try to win back the ball in five seconds. Otherwise rotate the inside pair.",
    cue: "Кто первым закрыл мяч?|Who pressed first?",
    easy: "Дайте восемь секунд|Allow eight seconds",
    hard: "Три секунды|Three seconds",
  },
];
export const library = [...base, ...extensions, ...kids];
export function template(
  group: number,
  stage: number,
  t: (s: string) => string,
): Plan {
  const younger = group === 0,
    short = younger && stage < 2;
  const ids = [
    ["islands", "duel", "pairs"],
    ["duel", "triangle", "zones"],
    ["switch", "recover", "zones"],
  ][group];
  const durations = short ? [3, 9, 16, 2, 13, 2] : [4, 9, 21, 2, 22, 2];
  const notes = [
    "Проверить поле и готовность. Обозначить цель.|Check the pitch and readiness. Explain the goal.",
    "Разогрев с мячом, плавно повышать темп.|Warm up with the ball, build pace gradually.",
    [
      "Показать решение. Начать с минимального давления.|Demonstrate. Start with minimal pressure.",
      "Разрешить активный отбор. Между сериями обсудить выбор.|Allow live defending. Discuss choices between rounds.",
      "Снять ограничения и наблюдать за решениями.|Remove constraints and observe choices.",
    ][stage],
    "Вода и перестроение|Water and reset",
    "Короткие серии с отдыхом. Последняя серия без подсказок.|Short rounds with rest. No prompts in the final round.",
    paths[group][5],
  ];
  const d = [undefined, ids[0], ids[1], undefined, ids[2], undefined];
  return {
    ...empty(),
    age: [7, 9, 12][group],
    team: paths[group][0],
    time: short ? 45 : 60,
    title: t(paths[group][1]) + " · " + t(phases[stage]),
    goal: t(paths[group][5]),
    blocks: notes.map((note, i) => ({
      phase: t(
        [
          "Ввод|Briefing",
          "Активация|Activation",
          "Основная часть|Main practice",
          "Пауза|Break",
          "Учебная игра|Game",
          "Итог|Review",
        ][i],
      ),
      note: t(note),
      min: durations[i],
      ...(d[i] ? { exercise: library.find((x) => x.id === d[i]) } : {}),
    })),
  };
}
export const weeks = [
  [
    "Поиск свободной зоны|Find free space",
    "Мяч в движении|Move with the ball",
    "Защита мяча|Shield the ball",
    "Путь к воротам|Towards goal",
    "Соперник впереди|Opponent ahead",
    "Соперник сбоку|Side pressure",
    "Соперник догоняет|Chasing defender",
    "Разные позиции защитника|Vary the defender",
    "Продвижение с мячом|Carry forward",
    "Смена темпа|Change speed",
    "После ведения — удар|Dribble and shoot",
    "Выбор способа атаки|Choose how to attack",
  ],
  [
    "Дуэль лицом к лицу|Head-on duel",
    "Боковое давление|Side pressure",
    "Погоня|Chase",
    "Чтение защитника|Read the defender",
    "Линия паса|Passing lane",
    "Первый приём и пас|Receive and pass",
    "Двое против одного|Two against one",
    "Треугольник после паса|Triangle after passing",
    "Удар после ведения|Finish after dribbling",
    "Удар после приёма|Finish after receiving",
    "Пас под удар|Set up a shot",
    "Свободное завершение|Free finishing",
  ],
  [
    "Окно для передачи|Passing window",
    "Приём дальней ногой|Back-foot reception",
    "Треугольники и ромбы|Triangles and diamonds",
    "Свободный игрок|Free player",
    "Преимущество 2×1|2v1 overload",
    "Третий игрок|Third player",
    "Смена позиций|Rotation",
    "Перевод атаки|Switch sides",
    "Давление на мяч|Press the ball",
    "Страховка|Cover",
    "Реакция на потерю|React to loss",
    "Первая передача после отбора|Pass after recovery",
  ],
];
const focus = [
  [
    "islands",
    "gates",
    "pairs",
    "gates",
    "duel",
    "duel",
    "duel",
    "pairs",
    "gates",
    "islands",
    "target",
    "pairs",
  ],
  [
    "duel",
    "duel",
    "duel",
    "duel",
    "triangle",
    "triangle",
    "overload",
    "triangle",
    "duel",
    "target",
    "finish",
    "zones",
  ],
  [
    "triangle",
    "switch",
    "triangle",
    "switch",
    "overload",
    "switch",
    "switch",
    "switch",
    "cover",
    "cover",
    "recover",
    "recover",
  ],
];
export function weekPlans(
  group: number,
  w: number,
  date: string,
  team: string,
  t: (v: string) => string,
) {
  const name = t(weeks[group][w]),
    main = library.find((d) => d.id === focus[group][w])!;
  return phases.map((phase, i) => {
    const plan = template(group, i, t),
      start = new Date(date + "T12:00Z");
    start.setUTCDate(start.getUTCDate() + 2 * i);
    plan.date = start.toISOString().slice(0, 10);
    plan.title = name + " · " + t(phase);
    plan.team = team;
    plan.goal = t("Наблюдение в игре|Observe in play") + " · " + name;
    plan.blocks[2].exercise = main;
    plan.blocks[2].note = name + ". " + plan.blocks[2].note;
    plan.blocks[4].note +=
      t(" Проверить без подсказки — | Observe without prompts — ") + name;
    plan.blocks[5].note = t(
      "Какое решение помогло сегодня? Что повторим?|What worked today? What should we revisit?",
    );
    return plan;
  });
}
