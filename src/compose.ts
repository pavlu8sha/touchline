import {
  type Drill,
  type Plan,
  stockItems,
  empty,
  issues,
  lastUsed,
  rescale,
  suits,
} from "./data.ts";
/* "Plan in a minute": picks drills for a group, a time and a theme. */
export type Wish = {
  stock?: Plan["stock"];
  age: number;
  players: number;
  time: number;
  topic: number;
  team: string;
};
type Role = "warm" | "main" | "game";
type Slot = { role?: Role; phase: string; note: string; share: number };
const slots = (time: number, age: number): Slot[] => {
  const warm: Slot = {
      role: "warm",
      phase: "Разминка|Warm-up",
      note: "Начать спокойно, темп повышать плавно.|Start easy, build pace gradually.",
      share: 10,
    },
    main: Slot = {
      role: "main",
      phase: "Основная часть|Main practice",
      note: "Короткие серии. Между ними один вопрос игрокам.|Short rounds with one question in between.",
      share: 16,
    },
    rest: Slot = {
      phase: "Пауза|Break",
      note: "Вода и перестроение|Water and reset",
      share: 2,
    },
    game: Slot = {
      role: "game",
      phase: "Учебная игра|Game",
      note: "Меньше подсказок, больше наблюдения.|Prompt less, observe more.",
      share: 18,
    },
    end: Slot = {
      phase: "Итог|Review",
      note: "Что сегодня получилось? Один вывод от игроков.|What worked today? One takeaway from players.",
      share: 2,
    };
  const next = { ...main, phase: "Новое задание|Next game" };
  if (time < 30) return [warm, main, game];
  /* Small children: shorter games and more breaks. */
  if (age < 8 && time >= 40)
    return [
      { ...warm, share: 7 },
      { ...main, share: 9 },
      rest,
      { ...next, share: 9 },
      ...(time >= 55 ? [rest, { ...next, share: 9 }] : []),
      rest,
      { ...game, share: 12 },
      end,
    ];
  if (time < 55) return [warm, main, rest, game, end];
  return [
    warm,
    main,
    rest,
    { ...main, phase: "Усложнение|Progression" },
    game,
    end,
  ];
};
/** Academy variations of one drill count as the same drill. */
export const family = (d: Drill) =>
  d.id.startsWith("academy-v1-") ? d.id.slice(0, -2) : d.id;
function rank(d: Drill, role: Role, w: Wish, log: Plan[]) {
  const spare = issues(d, { players: w.players } as Plan).spare;
  const level = w.age < 9 ? 1 : w.age < 12 ? 2 : 3;
  let cost = d.size > w.players ? 40 : (12 * spare) / w.players;
  /* The oldest suitable version, so U15 does not get a U5 drill. */
  cost += Math.max(0, w.age - d.age) / 3;
  if (role === "warm") {
    cost += d.level * 3 + (d.size > 4 ? 3 : 0);
    if (d.topic !== w.topic) cost += d.topic === 2 ? 1 : d.topic === 1 ? 2 : 4;
  } else cost += Math.abs(d.level - level) * 2;
  if (role === "game") cost -= Math.min(d.size, w.players, 10) / 3;
  const last = lastUsed(log, d.id, w.team);
  if (w.team.trim() ? last.team : last.any) cost += 4;
  return cost;
}
/** Suitable drills for one block, best first. */
export function options(
  role: Role,
  w: Wish,
  list: Drill[],
  log: Plan[],
  used = new Set<string>(),
): Drill[] {
  const young = list.filter((d) => {
    if (!suits(d, w.age) || used.has(family(d))) return false;
    if ((w.stock || d.id.startsWith("pilot66-")) && d.size > w.players)
      return false;
    const groups = Math.floor(w.players / d.size);
    return stockItems.every(
      (key) => groups * d[key] <= (w.stock?.[key] ?? Infinity),
    );
  });
  let fits = young.filter((d) =>
    role === "main"
      ? d.topic === w.topic
      : role === "game"
        ? d.topic === 5
        : d.topic !== 5,
  );
  /* Little ones have no drills on some themes: offer another theme. */
  if (role === "main" && !fits.length)
    fits = young.filter((d) => d.topic !== 5);
  const ranked = fits
    .map((d) => ({ d, cost: rank(d, role, w, log) }))
    .sort((a, b) => a.cost - b.cost);
  const seen = new Set<string>();
  return ranked.flatMap(({ d }) => {
    if (seen.has(family(d))) return [];
    seen.add(family(d));
    return [d];
  });
}
export type Draft = { plan: Plan; roles: (Role | undefined)[] };
export function compose(
  w: Wish,
  list: Drill[],
  log: Plan[],
  t: (s: string) => string,
  names: string[],
  random: () => number = Math.random,
): Draft {
  const parts = slots(w.time, w.age);
  const mins = rescale(
    parts.map((s) => s.share),
    w.time,
  );
  const used = new Set<string>();
  /* The theme comes first: a warm-up must not take its only drill. */
  const chosen: (Drill | undefined)[] = [];
  for (const role of ["main", "game", "warm"] as const)
    parts.forEach((s, i) => {
      if (s.role !== role) return;
      const free = options(role, w, list, log, used);
      /* One of the best few, so "Another" gives a different session. */
      const pick = free[Math.floor(random() * Math.min(4, free.length))];
      if (pick) used.add(family(pick));
      chosen[i] = pick;
    });
  const blocks = parts.map((s, i) => {
    const exercise = chosen[i];
    return {
      phase: t(s.phase),
      note: t(
        s.role && !exercise && w.stock
          ? "Нет подходящего упражнения. Проверьте инвентарь и состав.|No suitable drill. Check equipment and squad."
          : s.role === "game" && !exercise
            ? "Свободная игра малыми составами на маленькие ворота.|Free play in small sides on small goals."
            : s.role && !exercise
              ? "Игра с мячом на выбор тренера.|Ball game of the coach's choice."
              : s.note,
      ),
      min: mins[i],
      ...(exercise ? { exercise: structuredClone(exercise) } : {}),
    };
  });
  const main = blocks[1].exercise;
  return {
    roles: parts.map((s) => s.role),
    plan: {
      ...empty(),
      age: w.age,
      ...(w.stock ? { stock: w.stock } : {}),
      players: w.players,
      time: w.time,
      team: w.team,
      title: t(names[w.topic]) + " · U" + w.age,
      goal: main ? t(main.cue || main.goal) : "",
      blocks,
    },
  };
}
/** The next suitable drill for one block, skipping those already in the plan. */
export function swap(
  { plan, roles }: Draft,
  i: number,
  w: Wish,
  list: Drill[],
  log: Plan[],
): Draft {
  const role = roles[i],
    now = plan.blocks[i].exercise;
  if (!role) return { plan, roles };
  const others = new Set(
    plan.blocks.flatMap((b, j) =>
      b.exercise && j !== i ? [family(b.exercise)] : [],
    ),
  );
  const all = options(role, w, list, log, others);
  if (!all.length) return { plan, roles };
  const at = now ? all.findIndex((d) => family(d) === family(now)) : -1;
  const exercise = structuredClone(all[(at + 1) % all.length]);
  return {
    roles,
    plan: {
      ...plan,
      blocks: plan.blocks.map((b, j) => (j === i ? { ...b, exercise } : b)),
    },
  };
}
