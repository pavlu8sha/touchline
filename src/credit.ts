import { z } from "zod";
/* Who made a drill or a plan, which version it is and what others may do with
   it. Nothing here leaves the device until its owner sends a link. */
const author = z.string().trim().max(60);
const from = z.string().max(100).optional();
export const signature = author.optional();
export const credit = z.object({
  author,
  version: z.int().min(1).max(9999),
  /** Others may change it and pass it on. */
  remix: z.boolean(),
  from,
  /** It came from someone else's link. */
  got: z.boolean().optional(),
});
export const planCredit = z.object({
  author,
  /** 0 until the first link. */
  version: z.int().min(0).max(9999),
  from,
  /** What the last link carried, to count a new version only after a change. */
  mark: z.string().max(20).optional(),
});
export type Credit = z.infer<typeof credit>;
export type PlanCredit = z.infer<typeof planCredit>;
type Signed = { name: string; credit?: Credit };
export const plain: Credit = { author: "", version: 1, remix: true };
export const theirs = (d: { credit?: Credit }) => !!d.credit?.got;
/** Its author asked to show it as it is. */
export const locked = (d: { credit?: Credit }) => theirs(d) && !d.credit!.remix;
export const signed = (c?: { author: string; version: number }) =>
  c?.author ? `${c.author} · v${c.version}` : "";
/** The credit of a drawing saved over `source`. A new name starts a new count. */
export function derive(
  source: Signed | undefined,
  name: string,
  known = false,
): Credit {
  if (!source) return plain;
  if (known) return { ...plain, from: "Touchline" };
  const old = source.credit ?? plain;
  if (theirs(source)) return { ...plain, from: signed(old) || undefined };
  return {
    ...old,
    version: source.name === name ? Math.min(old.version + 1, 9999) : 1,
  };
}
/** A short fingerprint, only to notice a change. */
export function fingerprint(value: unknown) {
  let h = 5381;
  for (const c of JSON.stringify(value))
    h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
/** The credit for the next link of a plan. */
export function publish(
  old: PlanCredit | undefined,
  author: string,
  mark: string,
): PlanCredit {
  const version = old?.version ?? 0;
  return {
    author,
    from: old?.from,
    version: old?.mark === mark && version ? version : version + 1,
    mark,
  };
}
/** A plan taken from a link is the taker's own, with its origin noted. */
export const taken = (c?: PlanCredit): PlanCredit | undefined =>
  signed(c) ? { author: "", version: 0, from: signed(c) } : undefined;
