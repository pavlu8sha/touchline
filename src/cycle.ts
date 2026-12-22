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
