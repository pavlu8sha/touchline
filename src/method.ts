import { family } from "./compose.ts";
import { z } from "zod";
import { empty, rescale, type Drill, type Plan, type Piece } from "./data.ts";
import { library } from "./program.ts";
import { academy } from "./academy.ts";

export const themes = [
  [
    "Контроль мяча|Ball control",
    "После финта выйти в свободное пространство|Escape into space after a feint",
    "Смена темпа помогает уйти от соперника?|Does a change of pace beat the defender?",
    "После отбора уведи мяч за боковую линию.|On recovery carry over the side line.",
  ],
  [
    "Пас и поддержка|Passing and support",
    "Открыться после передачи под обратный пас|Move after passing to receive again",
    "Игрок снова предлагает себя после паса?|Does the passer offer a return option?",
    "После отбора найди партнёра или выйди за линию старта.|On recovery find a teammate or escape over the starting line.",
  ],
  [
    "Завершение|Finishing",
    "Первым касанием подготовить удар|Set up a shot with the first touch",
    "Удар следует до сближения с защитником?|Is the shot taken before pressure arrives?",
    "При отборе атакуй противоположную линию.|On recovery attack the opposite line.",
  ],
  [
    "Отбор и переход|Recovery and transition",
    "После потери сразу закрыть центр|Protect the middle immediately after losing possession",
    "Ближайший игрок мешает продвижению после потери?|Does the nearest player delay the counter?",
    "После отбора выйди из давления за три касания.|On recovery escape pressure in three touches.",
  ],
  [
    "Владение и ширина|Possession and width",
    "Растянуть защиту и найти дальнюю сторону|Stretch the defence and find the far side",
    "Партнёр на дальней стороне остаётся доступным?|Is the far-side player available?",
    "После отбора смени направление атаки.|On recovery switch the direction of play.",
  ],
];
export const stages = [
  "Знакомство|Explore",
  "Под давлением|Under pressure",
  "Перенос в игру|Transfer",
];
export const indexSchema = z.object({
  format: z.literal("touchline.index/1"),
  records: z
    .array(
      z.object({
        file: z.string().max(300),
        examples: z.array(z.string().max(60)).max(20).optional(),
        part: z.int().positive(),
        kind: z.string().max(60),
        age: z.int().min(0).max(18),
        minutes: z.int().min(0).max(360),
        tags: z.array(z.int().min(0).max(4)).max(5),
        key: z.string().max(20),
        id: z.string().max(40),
      }),
    )
    .max(4000),
});
export type RecordIndex = z.infer<typeof indexSchema>["records"];
const spec = z.object({
  age: z.int().min(6).max(17),
  players: z.int().min(4).max(24),
  time: z.int().min(30).max(100),
  date: z.iso.date(),
  team: z.string().trim().min(1),
  focus: z.int().min(0).max(4),
  stage: z.int().min(-1).max(2),
});
export type Request = z.infer<typeof spec>;
type T = (s: string) => string;
export function past(q: Request, log: Plan[]) {
  return log
    .filter(
      (p) =>
        p.team.trim().toLowerCase() === q.team.trim().toLowerCase() &&
        p.date < q.date &&
        p.blocks.some((b) => b.exercise),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}
function game(q: Request): Drill {
  const max = q.age <= 7 ? 3 : q.age <= 9 ? 4 : 5;
  const side = Array.from({ length: max - 1 }, (_, i) => max - i)
    .sort((a, b) => (q.players % (2 * a)) - (q.players % (2 * b)))
    .find((k) => k * 2 <= q.players)!;
  const pieces: Piece[] = [];
  const put = (type: Piece["type"], x: number, y: number) =>
    pieces.push({ type, x, y, id: String(pieces.length) });
  for (let i = 0; i < side; i++) {
    const y = ((i + 1) * 150) / (side + 1);
    put("blue", 65 + (i % 2) * 45, y);
    put("red", 235 - (i % 2) * 45, y);
  }
  put("ball", 150, 75);
  for (const x of [14, 286]) for (const y of [54, 96]) put("cone", x, y);
  return {
    ...library.find((d) => d.id === "pairs")!,
    id: "transfer-" + q.focus + "-" + side,
    topic: 5,
    name:
      side +
      "×" +
      side +
      " · Свободная игра|" +
      side +
      "v" +
      side +
      " · Free play",
    rules:
      "Гол между фишками на линии соперника. В последней серии играйте без подсказок и бонусов.|Score between cones on the opposing line. Play the last round without prompts or bonuses.",
    goal: themes[q.focus][1],
    cue: themes[q.focus][2],
    size: side * 2,
    field:
      side === 2
        ? "14 × 10"
        : side === 3
          ? "20 × 14"
          : side === 4
            ? "26 × 18"
            : "32 × 22",
    balls: 1,
    bibs: side,
    cones: 4,
    goals: 0,
    frames: [pieces],
    easy: "Расширить ворота|Widen the target",
    hard: "Сузить ворота|Narrow the target",
  };
}
const ids = [
  ["duel", "gates", "pairs"],
  ["triangle", "overload", "pairs"],
  ["target", "finish", "pairs"],
  ["cover", "recover", "pairs"],
  ["zones", "switch", "pairs"],
];
const topics = [2, 1, 3, 4, 5];
export function buildSession(request: Request, log: Plan[], t: T) {
  const q = spec.parse(request);
  const history = past(q, log);
  const prior = history.find(
    (p) =>
      p.method?.focus === q.focus &&
      p.age === q.age &&
      p.blocks.some((b) =>
        b.exercise?.id.startsWith("transfer-" + q.focus + "-"),
      ),
  );
  const previous = prior?.method;
  const stage =
    q.stage >= 0
      ? q.stage
      : previous
        ? Math.min(2, previous.stage + (previous.outcome === "ready" ? 1 : 0))
        : 0;
  const [title, goal, observe, transition] = themes[q.focus];
  const recent = new Set(
    history
      .slice(0, 2)
      .flatMap((p) =>
        p.blocks.map((b) => (b.exercise ? family(b.exercise) : "")),
      ),
  );
  const drills = [...library, ...academy.slice(0, 25)];
  const chosen = new Set<string>();
  function pick(pool: Drill[]) {
    const choices = pool.filter(
      (d) => d.age <= q.age && d.size <= q.players && !chosen.has(d.id),
    );
    const score = (d: Drill) =>
      Number(recent.has(family(d))) * 5 + (q.players % d.size) * 2;
    const d = choices.sort((a, b) => score(a) - score(b))[0];
    if (!d) throw Error("No suitable drill");
    chosen.add(d.id);
    return structuredClone(d);
  }
  const byId = (id: string) => library.find((d) => d.id === id)!;
  const first = pick(
    (q.focus === 1 || q.focus === 4
      ? ["triangle", "islands", "gates"]
      : ["gates", "islands"]
    ).map(byId),
  );
  const themed = drills.filter(
    (d) => d.topic === topics[q.focus] && d.id.startsWith("academy-"),
  );
  const core =
    q.age <= 7
      ? {
          ...structuredClone(byId("pairs")),
          id: "play-pairs-" + q.focus,
          topic: topics[q.focus],
          name:
            "2×2 · " + title.split("|")[0] + "|2v2 · " + title.split("|")[1],
          goal,
          cue: observe,
          rules: [
            "Очко за ведение через линию после смены направления.|Score by carrying across the line after a change of direction.",
            "Сделайте пас, снова откройтесь и примите мяч за линией.|Pass, move again and receive beyond the line.",
            "Сделайте ворота из двух фишек. Забивайте низом после приёма.|Make a cone gate. Finish low after receiving.",
            "После потери вернитесь между мячом и своей линией. Очко за выход за линию соперника.|Recover between the ball and your line. Score by crossing the opposite line.",
            "Начните с разных краёв. Найдите партнёра и пересеките линию с мячом.|Start wide apart. Find your partner and carry over the line.",
          ][q.focus],
        }
      : pick([...ids[q.focus].slice(0, -1).map(byId), ...themed]);
  if (q.age <= 7 && q.focus === 2) core.cones = Math.max(2, core.cones);
  const blocks: [Drill | undefined, string, string][] = [
    [
      first,
      "Вход с мячом|Ball activation",
      q.age <= 7
        ? "Начните с показа. Один сигнал — одно действие.|Demonstrate first. One cue, one action."
        : "Сначала в удобном темпе, затем со сменой направления.|Start at a comfortable pace, then change direction.",
    ],
    [
      core,
      "Решение|Decision",
      stage === 0
        ? "Сначала медленно. Затем добавьте сопротивление.|Walk through, then introduce opposition."
        : stage === 1
          ? "Защитник начинает ближе. Сохраните выбор действия.|Start the defender closer. Keep more than one option."
          : "Не подсказывайте решение. Спросите игрока после эпизода.|Let players decide. Ask after the action.",
    ],
  ];
  if (q.age >= 8) {
    const pressure = pick([
      ...themed.filter((d) => d.bibs > 0),
      ...ids[q.focus].map(byId),
    ]);
    if (q.age >= 10 && stage > 0) {
      const advanced = academy.find(
        (d) =>
          d.id ===
          pressure.id.slice(0, -1) + (stage === 2 && q.age >= 12 ? "3" : "2"),
      );
      if (advanced) Object.assign(pressure, structuredClone(advanced));
    }
    blocks.push([
      pressure,
      "После смены владения|Possession change",
      transition,
    ]);
  }
  blocks.push(
    [
      undefined,
      "Вода|Water",
      "Проверить самочувствие и перестроить поле.|Check readiness and reset the pitch.",
    ],
    [game(q), "Игра|Game", observe],
  );
  const weights =
    q.age <= 7
      ? [10, 12, 2, 21]
      : q.age <= 9
        ? [10, 12, 12, 2, 24]
        : [10, 15, 18, 2, 30];
  if (stage === 2) {
    weights[1] -= 3;
    weights[weights.length - 1] += 3;
  }
  const mins = rescale(weights, q.time);
  const plan: Plan = {
    ...empty(),
    method: { focus: q.focus, stage },
    title: t(title) + " · " + t(stages[stage]),
    team: q.team,
    date: q.date,
    players: q.players,
    time: q.time,
    age: q.age,
    goal: t(goal),
    blocks: blocks.map(([d, phase, note], i) => {
      const extra = d ? q.players % d.size : 0;
      const setup = d
        ? [
            Math.floor(q.players / d.size) + " × " + d.size,
            extra
              ? t("На смене|Rotating") +
                " " +
                extra +
                ". " +
                t("Смена после каждого эпизода.|Rotate every action.")
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "";
      return {
        exercise: d,
        min: mins[i],
        phase: t(phase),
        note: [
          setup,
          t(note),
          q.age <= 7 && i === 1 ? t(transition) : "",
          i === 0 ? t(goal) : "",
        ]
          .filter(Boolean)
          .join(" — "),
      };
    }),
  };
  return {
    plan,
    prior,
    stage,
    last: history[0],
    repeated: plan.blocks.filter(
      (b) => b.exercise && recent.has(family(b.exercise)),
    ).length,
  };
}
