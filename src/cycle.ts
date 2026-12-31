import type { Match } from "./match.ts";
import { empty, shortage, type Data, type Drill, type Stock } from "./data.ts";
import { compose, type Wish } from "./compose.ts";
import { z } from "zod";
import { type Plan, uid } from "./data.ts";
import { weekPlans } from "./program.ts";
import { sessions, clubDrill } from "./club.ts";
export const methods = [...new Set(sessions.flatMap((s) => s.ids))].map(
  (key) => {
    const s = sessions.find((s) => s.ids.includes(key))!;
    return clubDrill(key, s.mins[s.ids.indexOf(key)]);
  },
);
export const slot = z
  .object({
    format: z.literal("coach.session/1"),
    team: z.string().trim().min(1).max(200),
    date: z.iso.date(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
    players: z.int().min(1).max(100),
  })
  .strict();
export function outline(p: Plan, t: (s: string) => string) {
  const blocks = p.blocks.map(({ exercise: d, min, phase }) => ({
    name: d ? t(d.name) : phase || t("Пауза|Break"),
    rules: d ? t(d.rules) : "",
    min,
  }));
  const file = JSON.stringify({
    format: "touchline.plan/1",
    date: p.date,
    time: p.kickoff,
    team: p.team,
    players: p.players,
    title: p.title,
    blocks,
  });
  if (
    !p.title.trim() ||
    !p.date ||
    !p.kickoff ||
    !p.team.trim() ||
    !blocks.length ||
    blocks.length > 100 ||
    new Blob([file]).size > 512000
  )
    throw Error();
  return file;
}
export function offset(date: string, n: number) {
  const day = new Date(date + "T12:00Z");
  day.setUTCDate(day.getUTCDate() + n);
  return day.toISOString().slice(0, 10);
}
export function cycle(
  group: number,
  w: number,
  date: string,
  team: string,
  count: number,
  t: (v: string) => string,
) {
  if (
    !team.trim() ||
    w + count > 12 ||
    count < 1 ||
    !z.iso.date().safeParse(date).success
  )
    throw Error();
  const plans = Array.from({ length: count }, (_, i) =>
    weekPlans(group, w + i, offset(date, i * 7), team.trim(), t),
  ).flat();
  if (plans.some((p) => !z.iso.date().safeParse(p.date).success)) throw Error();
  return plans;
}
export function snapshot(p: Plan): Plan {
  return {
    ...structuredClone(p),
    id: uid(),
    date: "",
    kickoff: undefined,
    attendance: undefined,
    review: "",
  };
}
export const pathways = [
  {
    title: "Пас и открывание|Passing and support",
    keys: ["pass", "triangle", "overlap", "lanes"],
    check:
      "После передачи игрок выходит из тени защитника. Остановите эпизод до приёма и попросите показать два направления продолжения.|After passing, move out of the defender’s shadow. Freeze before reception and ask for two possible next passes.",
  },
  {
    title: "Разрезать линию|Breaking lines",
    keys: ["split", "lane", "three", "four"],
    check:
      "Считайте передачи, после которых партнёр принял мяч лицом к воротам за линией защиты. Если их мало, расширьте коридор.|Count passes received beyond the defensive line facing goal. Widen the lane if few succeed.",
  },
  {
    title: "Решения под давлением|Decisions under pressure",
    keys: ["warm", "duel", "hand", "neutral"],
    check:
      "Перед приёмом игрок проверяет дальнее плечо. Если он всё время играет назад, дайте защитнику более дальнюю стартовую позицию.|Look over the far shoulder before receiving. If play always goes backwards, move the defender’s starting point further away.",
  },
  {
    title: "Перенос в игру|Transfer to play",
    keys: ["two", "parallel", "match"],
    check:
      "Уберите ограничения в последней серии. Отметьте, сколько раз команда сама сменила направление атаки после давления.|Remove constraints in the last round. Count spontaneous switches of attack after pressure.",
  },
];

export type Load = NonNullable<Plan["micro"]>["load"];
export const loads = {
  low: "Низкая|Low",
  medium: "Средняя|Medium",
  high: "Высокая|High",
};
export function weekDays(date: string) {
  const monday = (new Date(date + "T12:00Z").getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => offset(date, i - monday));
}
// Use calendar days, never elapsed local hours. At most one fixture on each
// side, including neighbouring weeks. A match on the day takes precedence.
export const distance = (date: string, matchDay: string) =>
  (Date.parse(date) - Date.parse(matchDay)) / 86400000;

export function nearby(date: string, matches: Match[], team: string) {
  const dates = matches
    .filter(
      (m) => m.team === team && m.date && Math.abs(distance(date, m.date)) <= 7,
    )
    .map((m) => m.date)
    .sort();
  if (dates.includes(date)) return [date];
  return [
    dates.filter((d) => d < date).at(-1),
    dates.find((d) => d > date),
  ].filter((d): d is string => !!d);
}
export function matchLabel(date: string, dates: string[]) {
  return (
    dates
      .map((d) => {
        const n = distance(date, d);
        return n === 0 ? "MD" : "MD" + (n > 0 ? "+" : "−") + Math.abs(n);
      })
      .join(" / ") || "—"
  );
}
export function suggestLoad(date: string, dates: string[], age: number): Load {
  const gap = Math.min(...dates.map((d) => Math.abs(distance(date, d))));
  if (gap <= 1) return "low";
  if (gap === 3 && age >= 12) return "high";
  return "medium";
}

export function proposeDay(
  w: Wish & {
    date: string;
    load: Load;
    dates: string[];
    teamId?: string;
    goal: string;
    stock?: Stock;
  },
  list: Drill[],
  log: Plan[],
  t: (s: string) => string,
  topics: string[],
) {
  const properties = { ...empty(), players: w.players, stock: w.stock };
  const available = list.filter(
    (d) =>
      d.size <= w.players &&
      !shortage({
        ...properties,
        blocks: [{ exercise: d, min: d.min, note: "" }],
      }).length,
  );
  const { plan, roles } = compose(w, available, log, t, topics);
  if (roles.some((role, i) => role && !plan.blocks[i].exercise)) return;
  return {
    ...plan,
    date: w.date,
    teamId: w.teamId,
    goal: w.goal.trim() || plan.goal,
    stock: w.stock,
    micro: { load: w.load, dates: [...w.dates] },
  };
}
type GroupRef = Pick<Plan, "team" | "teamId" | "attendance">;
const nameKey = (s: string) => s.trim().toLowerCase();
export function sameGroup(data: Data, a: GroupRef, b: GroupRef) {
  const left = a.attendance?.team ?? a.teamId;
  const right = b.attendance?.team ?? b.teamId;
  if (left && right) return left === right;
  const key = nameKey(a.team);
  if (!key || key !== nameKey(b.team) || data.retiredTeamNames?.includes(key)) return false;
  const possible = new Set([left, right].filter(Boolean));
  for (const group of data.teams ?? []) if (nameKey(group.name) === key) possible.add(group.id);
  for (const row of data.log) {
    const id = row.attendance?.team ?? row.teamId;
    if (id && nameKey(row.team) === key) possible.add(id);
  }
  return possible.size <= 1;
}
export function occupied(data: Data, plan: GroupRef & Pick<Plan, "date">) {
  return [...data.log, ...data.plans].some(
    (p) =>
      p.date === plan.date &&
      sameGroup(data, p, plan),
  );
}
export function addWeek(data: Data, proposals: Plan[]) {
  const plans = data.plans.slice();
  for (const p of proposals) {
    if (!p.date || occupied({ ...data, plans }, p)) return;
    plans.push(p);
  }
  return plans;
}
