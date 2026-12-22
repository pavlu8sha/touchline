import {
  clock,
  episode,
  link,
  sorted,
  still,
  tags,
  type Label,
  type Mark,
  type Review,
} from "./review.ts";
type T = (s: string) => string;

/** A mark type: one of the six built in, or the coach's own inside one. */
export type Kind = { tag: number; label?: string };
export const key = (k: Kind) => (k.label ? "l:" + k.label : "t:" + k.tag);
export const kindName = (k: Kind, t: T) => k.label ?? t(tags[k.tag]);
export const kinds = (labels: Label[]): Kind[] => [
  ...tags.map((_, tag) => ({ tag })),
  ...labels.map((l) => ({ tag: l.tag, label: l.name })),
];
/** Own types plus those still used by older marks after being removed. */
export function kindsFor(labels: Label[], marks: Mark[]) {
  const all = kinds(labels),
    known = new Set(all.map(key));
  for (const m of marks)
    if (!known.has(key(m))) {
      known.add(key(m));
      all.push({ tag: m.tag, label: m.label });
    }
  return all;
}
/** Adds an own type; nothing if the name is empty or already taken. */
export function addLabel(labels: Label[], name: string, tag: number) {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 30),
    same = (s: string) => s.toLowerCase() === clean.toLowerCase();
  if (
    !clean ||
    labels.length >= 24 ||
    labels.some((l) => same(l.name)) ||
    tags.some((s) => s.split("|").some(same))
  )
    return undefined;
  return [...labels, { name: clean, tag }];
}

/** Half and minute of a moment, once the coach has marked the kick-offs. */
export function moment(r: Review, at: number) {
  const { first, second } = r.kickoff ?? {};
  const from = (half: 1 | 2, start?: number) => ({
    half,
    minute: start === undefined ? undefined : Math.floor((at - start) / 60) + 1,
  });
  if (second !== undefined && at >= second) return from(2, second);
  if (first !== undefined) return at >= first ? from(1, first) : undefined;
  return second === undefined ? undefined : from(1);
}
export function momentText(r: Review, at: number, t: T) {
  const m = moment(r, at);
  if (!m) return "";
  return m.half + t("Т|H") + (m.minute ? " " + m.minute + "′" : "");
}

export type Count = { first: number; second: number; all: number };
export function tally(r: Review, marks: Mark[]) {
  const rows = new Map<string, Kind & Count>(),
    players = new Map<
      string,
      { id: string; good: number; bad: number; all: number }
    >();
  for (const m of marks) {
    const k = key(m),
      row = rows.get(k) ?? {
        tag: m.tag,
        label: m.label,
        first: 0,
        second: 0,
        all: 0,
      },
      half = moment(r, m.at)?.half;
    row.all++;
    if (half === 1) row.first++;
    if (half === 2) row.second++;
    rows.set(k, row);
    if (!m.player) continue;
    const p = players.get(m.player) ?? {
      id: m.player,
      good: 0,
      bad: 0,
      all: 0,
    };
    p.all++;
    if (m.tag === 0) p.good++;
    if (m.tag === 1) p.bad++;
    players.set(m.player, p);
  }
  const most = (a: { all: number }, b: { all: number }) => b.all - a.all;
  return {
    kinds: [...rows.values()].sort(most),
    players: [...players.values()].sort(most),
  };
}

/** A spreadsheet must read a note as text, never as a formula. */
const cell = (v: string | number, sep: string) => {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s.includes(sep) || /["\n\r]/.test(s)
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
};
/** One row per mark. Excel in Russian expects semicolons. */
export function csv(
  r: Review,
  marks: Mark[],
  player: (id: string) => string,
  t: T,
  sep: string,
) {
  const head = [
    "Время|Time",
    "Секунда|Second",
    "Тайм|Half",
    "Минута|Minute",
    "Тип|Type",
    "Категория|Category",
    "Игрок|Player",
    "Заметка|Note",
    "Ссылка|Link",
  ].map(t);
  const rows = sorted(marks).map((m) => {
    const at = still(r) ? undefined : moment(r, m.at);
    return [
      still(r) ? "" : clock(m.at),
      still(r) ? "" : Math.floor(m.at),
      at?.half ?? "",
      at?.minute ?? "",
      kindName(m, t),
      t(tags[m.tag]),
      m.player ? player(m.player) : "",
      m.note.trim(),
      link(r, m),
    ];
  });
  return [head, ...rows]
    .map((row) => row.map((v) => cell(v, sep)).join(sep))
    .join("\r\n");
}

export type Segment = { from: number; to: number };
/** Episodes in time order. Overlapping ones become one, so nothing repeats. */
export function segments(marks: Mark[], duration: number) {
  const out: Segment[] = [];
  for (const m of sorted(marks)) {
    const { from, to } = episode(m),
      end = Math.min(to, duration);
    if (from >= end) continue;
    const last = out.at(-1);
    if (last && from <= last.to) last.to = Math.max(last.to, end);
    else out.push({ from, to: end });
  }
  return out;
}
/** The mark whose caption belongs to this moment. */
export const captioned = (marks: Mark[], at: number) =>
  sorted(marks)
    .filter((m) => episode(m).from <= at + 0.001 && episode(m).to >= at)
    .at(-1);
/** Length of the cut in seconds, with stops on drawings. */
export const length = (marks: Mark[], duration: number, hold: number) =>
  segments(marks, duration).reduce((n, s) => n + s.to - s.from, 0) +
  hold * marks.filter((m) => m.draw?.length && m.at < duration).length;
