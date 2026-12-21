import { validate, type Data } from "./data.ts";
export type Remote = { revision: number; payload: unknown };
export function decide(
  base: string | null,
  local: Data,
  remote: Remote | null,
) {
  const here = JSON.stringify(validate(local));
  if (!remote) return base === null ? "push" : "conflict";
  const there = JSON.stringify(validate(remote.payload));
  if (here === there) return "clean";
  if (base === null) return "conflict";
  if (base === here) return "pull";
  if (base === there) return "push";
  return "conflict";
}
