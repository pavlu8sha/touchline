import type { Plan } from "./data.ts";
/** A session being run on the pitch. Time is derived from timestamps, so it
    stays right when the phone locks or the page reloads. */
export type Live = {
  plan: Plan;
  index: number;
  /** Milliseconds already spent on each block. */
  spent: number[];
  /** When the current block was last started, or null on pause. */
  since: number | null;
};
const key = "touchline.live";
export const begin = (plan: Plan, now: number): Live => ({
  plan,
  index: 0,
  spent: plan.blocks.map(() => 0),
  since: now,
});
export const elapsed = (l: Live, now: number) =>
  l.spent[l.index] + (l.since === null ? 0 : Math.max(0, now - l.since));
function settle(l: Live, now: number): Live {
  const spent = l.spent.slice();
  spent[l.index] = elapsed(l, now);
  return { ...l, spent, since: l.since === null ? null : now };
}
export const pause = (l: Live, now: number): Live => ({
  ...settle(l, now),
  since: null,
});
export const resume = (l: Live, now: number): Live =>
  l.since === null ? { ...l, since: now } : l;
export function go(l: Live, index: number, now: number): Live {
  if (index < 0 || index >= l.plan.blocks.length) return l;
  return { ...settle(l, now), index };
}
export const extend = (l: Live, minutes: number): Live => ({
  ...l,
  plan: {
    ...l.plan,
    blocks: l.plan.blocks.map((b, i) =>
      i === l.index ? { ...b, min: Math.min(180, b.min + minutes) } : b,
    ),
  },
});
/** Whole minutes for the journal; a block run for 20+ seconds counts as one. */
export const actual = (l: Live, now: number) =>
  settle(l, now).spent.map((ms) =>
    ms < 20_000 ? 0 : Math.min(180, Math.max(1, Math.round(ms / 60_000))),
  );
export function clock(ms: number) {
  const s = Math.floor(Math.abs(ms) / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function stored(check: (p: unknown) => Plan): Live | undefined {
  try {
    const l = JSON.parse(localStorage.getItem(key)!) as Live;
    const plan = check(l.plan);
    const ok =
      Array.isArray(l.spent) &&
      l.spent.length === plan.blocks.length &&
      l.spent.every((n) => Number.isFinite(n) && n >= 0) &&
      Number.isInteger(l.index) &&
      !!plan.blocks[l.index] &&
      (l.since === null || Number.isFinite(l.since));
    return ok ? { ...l, plan } : undefined;
  } catch {
    return undefined;
  }
}
export function store(l?: Live) {
  try {
    if (l) localStorage.setItem(key, JSON.stringify(l));
    else localStorage.removeItem(key);
  } catch {
    /* The session goes on without surviving a reload. */
  }
}
