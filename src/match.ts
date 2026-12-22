import { z } from "zod";
/* Types only: data.ts reads this file. */
import type { Team } from "./data.ts";

const unit = z.number().min(0).max(1),
  color = z.string().regex(/^#[0-9a-f]{6}$/i);
const sub = z.object({
  id: z.string(),
  minute: z.int().min(1).max(130),
  off: z.string(),
  on: z.string(),
});
export const match = z.object({
  id: z.string(),
  team: z.string(),
  opponent: z.string().max(60),
  date: z.union([z.literal(""), z.iso.date()]),
  time: z.string().regex(/^(\d\d:\d\d)?$/),
  minutes: z.int().min(10).max(130),
  formation: z.string().max(20),
  shirt: color,
  keeper: color,
  /** Starters by place, keeper first; an empty string is a free place. */
  spots: z
    .array(z.object({ x: unit, y: unit, player: z.string() }))
    .min(1)
    .max(11),
  bench: z.array(z.string()).max(60),
  subs: z.array(sub).max(60),
  notes: z.string().max(2000),
});
export type Match = z.infer<typeof match>;
export type Sub = z.infer<typeof sub>;

/** Shapes by the number of players on the pitch, keeper included. */
export const shapes: Record<number, string[]> = {
  5: ["1-2-1", "2-2", "2-1-1"],
  6: ["2-2-1", "1-3-1", "3-2"],
  7: ["2-3-1", "3-2-1", "2-2-2"],
  8: ["3-3-1", "2-4-1", "3-2-2"],
  9: ["3-3-2", "3-4-1", "3-2-3"],
  11: ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-3-2"],
};
export const sizes = Object.keys(shapes).map(Number);
export const sizeOf = (formation: string) =>
  formation.split("-").reduce((n, s) => n + +s, 1);
const usual = (age: number): [number, number] =>
  age <= 7 ? [5, 40] : age <= 10 ? [7, 50] : age <= 12 ? [9, 60] : [11, 80];

/** Places on an upright pitch, our goal at the bottom, 0 to 1. */
export function layout(formation: string) {
  const lines = formation.split("-").map(Number),
    round = (n: number) => Math.round(n * 1000) / 1000;
  return [
    { x: 0.5, y: 0.9 },
    ...lines.flatMap((n, i) =>
      Array.from({ length: n }, (_, j) => ({
        x: round(
          (j + 1) / (n + 1) + (n > 2 ? ((j / (n - 1)) * 2 - 1) * 0.07 : 0),
        ),
        y: round(
          0.76 - (lines.length > 1 ? (i * 0.58) / (lines.length - 1) : 0.2),
        ),
      })),
    ),
  ];
}
export function newMatch(team: Team, date: string, last?: Match): Match {
  const [size, minutes] = usual(team.age),
    formation = last?.formation ?? shapes[size][0];
  return {
    id: crypto.randomUUID(),
    team: team.id,
    opponent: "",
    date,
    time: "",
    minutes: last?.minutes ?? minutes,
    formation,
    shirt: last?.shirt ?? "#143457",
    keeper: last?.keeper ?? "#f2a900",
    spots: layout(formation).map((s) => ({ ...s, player: "" })),
    bench: team.players.map((x) => x.id),
    subs: [],
    notes: "",
  };
}
/** New shape: players keep their order, those without a place go to the bench. */
export function reshape(m: Match, formation: string): Match {
  const places = layout(formation),
    lost = m.spots.slice(places.length).map((s) => s.player);
  return {
    ...m,
    formation,
    spots: places.map((s, i) => ({ ...s, player: m.spots[i]?.player ?? "" })),
    bench: [...m.bench, ...lost.filter(Boolean)],
  };
}
/** Fills free places from the bench in list order. */
export function fill(m: Match): Match {
  const bench = m.bench.slice();
  return {
    ...m,
    spots: m.spots.map((s) =>
      s.player ? s : { ...s, player: bench.shift() ?? "" },
    ),
    bench,
  };
}
/** Puts a player in a place. Whoever was there takes the player's old place. */
export function put(m: Match, player: string, place: number): Match {
  const from = m.spots.findIndex((s) => s.player === player),
    out = m.spots[place].player;
  if (from === place) return m;
  const bench = m.bench.filter((id) => id !== player);
  if (from < 0 && out) bench.push(out);
  return {
    ...m,
    bench,
    spots: m.spots.map((s, i) =>
      i === place ? { ...s, player } : i === from ? { ...s, player: out } : s,
    ),
  };
}
/** To the bench, or out of the squad. */
export function drop(m: Match, player: string, bench: boolean): Match {
  const rest = m.bench.filter((id) => id !== player);
  return {
    ...m,
    spots: m.spots.map((s) => (s.player === player ? { ...s, player: "" } : s)),
    bench: bench ? [...rest, player] : rest,
  };
}

/** Plays the match through its substitutions. */
export function play(m: Match) {
  const on = new Map<string, number>(),
    minutes = new Map<string, number>(),
    wrong = new Set<string>();
  const squad = [...m.spots.map((s) => s.player).filter(Boolean), ...m.bench];
  for (const id of squad) minutes.set(id, 0);
  for (const s of m.spots) if (s.player) on.set(s.player, 0);
  const leave = (id: string, at: number) => {
    minutes.set(id, minutes.get(id)! + at - on.get(id)!);
    on.delete(id);
  };
  const order = m.subs
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.minute - b.s.minute || a.i - b.i)
    .map((v) => v.s);
  for (const s of order) {
    if (
      s.minute >= m.minutes ||
      !on.has(s.off) ||
      on.has(s.on) ||
      !minutes.has(s.on)
    ) {
      wrong.add(s.id);
      continue;
    }
    leave(s.off, s.minute);
    on.set(s.on, s.minute);
  }
  const last = [...on.keys()];
  for (const id of last) leave(id, m.minutes);
  return { minutes, wrong, order, last };
}
/** Who is on the pitch just before a new substitution at this minute. */
export function onPitch(m: Match, minute: number) {
  return play({
    ...m,
    subs: m.subs.filter((s) => s.minute <= minute),
  }).last;
}
/** Rolling changes that even out the minutes. The keeper stays. */
export function rotate(m: Match, parts = 4): Sub[] {
  const keeper = m.spots[0].player,
    subs: Sub[] = [];
  for (let k = 1; k < parts; k++) {
    const minute = Math.round((m.minutes * k) / parts);
    const { minutes, last } = play({ ...m, minutes: minute, subs }),
      time = (id: string) => minutes.get(id)!,
      field = last
        .filter((id) => id !== keeper)
        .sort((a, b) => time(b) - time(a)),
      waiting = [...minutes.keys()]
        .filter((id) => !last.includes(id))
        .sort((a, b) => time(a) - time(b));
    for (let i = 0; i < Math.min(field.length, waiting.length); i++) {
      if (time(field[i]) <= time(waiting[i])) break;
      subs.push({
        id: crypto.randomUUID(),
        minute,
        off: field[i],
        on: waiting[i],
      });
    }
  }
  return subs;
}
/** Black or white, whichever reads better on the shirt. */
export function ink(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#102922" : "#ffffff";
}
/** Splits a note into lines for the printed sheet. */
export function wrap(text: string, limit: number, lines: number) {
  const out: string[] = [];
  for (const row of text.split("\n")) {
    let line = "";
    for (const word of row
      .split(/\s+/)
      .flatMap((w) => w.match(new RegExp(`.{1,${limit}}`, "gu")) ?? [])) {
      if (line && line.length + 1 + word.length > limit) {
        out.push(line);
        line = word;
      } else line += (line ? " " : "") + word;
    }
    out.push(line);
  }
  while (out.length && !out.at(-1)) out.pop();
  return out.length > lines
    ? [...out.slice(0, lines - 1), out[lines - 1].slice(0, limit - 1) + "…"]
    : out;
}
