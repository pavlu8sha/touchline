import { z } from "zod";
import { label, review } from "./review.ts";
import { match } from "./match.ts";
import { folder } from "./folders.ts";
import { credit, planCredit, signature } from "./credit.ts";
import { guides } from "./guides.ts";
import { drills, difficulty } from "../studio/catalog.js";
import { decode, readWorkspace } from "../studio/model.js";
export const types = [
  "blue",
  "red",
  "ball",
  "cone",
  "goal",
  "dummy",
  "ladder",
  "zone",
  "pass",
  "run",
  "dribble",
] as const;
const unit = z.number().min(0).max(300),
  height = unit.max(150),
  num = z.int().min(1).max(100);
// Incoming transition, timed as percentages of one frame interval.
const motion = z
  .object({
    start: z.int().min(0).max(99),
    end: z.int().min(1).max(100),
    curve: z.number().min(-45).max(45),
    action: z.enum(["run", "pass", "shot", "carry", "loft"]),
  })
  .refine((v) => v.start < v.end);
const item = z.object({
  parriedBy: z.string().optional(),
  motion: motion.optional(),
  id: z.string(),
  type: z.enum(types),
  x: unit,
  y: height,
  x2: unit.optional(),
  y2: height.optional(),
  bend: z.number().min(-80).max(80).optional(),
  /* Where the player looks, degrees clockwise from the right. */
  look: z.number().min(0).max(360).optional(),
});
const frame = z.array(item).max(500);
const behaviour = z.object({
  keeper: z.string().optional(),
  profiles: z
    .array(
      z.object({
        id: z.string(),
        pace: z.int().min(1).max(5),
        vision: z.int().min(1).max(5),
        reaction: z.int().min(1).max(5),
      }),
    )
    .max(11)
    .optional(),
  attack: z.enum(["combine", "wide", "direct"]),
  defence: z.enum(["press", "cover", "mark"]),
});
const drill = z.object({
  credit: credit.optional(),
  tactics: z
    .object({
      blue: behaviour,
      red: behaviour,
      seconds: z.union([z.literal(6), z.literal(10), z.literal(14)]),
    })
    .optional(),
  duel: z
    .object({
      pressure: z.int().min(0).max(5),
      delay: z.int().min(100).max(800),
      aim: z.number().min(-2.5).max(2.5),
      height: z.number().min(0).max(2.5),
      speed: z.number().min(9).max(24),
    })
    .optional(),
  tempo: z.number().min(0.4).max(5).optional(),
  id: z.string(),
  name: z.string().trim().min(1),
  goal: z.string(),
  rules: z.string(),
  cue: z.string(),
  easy: z.string(),
  hard: z.string(),
  topic: num.max(5),
  age: num,
  size: num,
  min: z.int().min(1).max(180),
  level: num.max(3),
  field: z.string(),
  pitch: z.enum(["full", "half", "blank"]),
  guides: z.array(z.enum(guides)).max(2).optional(),
  cover: z.int().min(0).max(59).optional(),
  frames: z.array(frame).min(1).max(60),
  balls: z.int().nonnegative(),
  bibs: z.int().nonnegative(),
  cones: z.int().nonnegative(),
  goals: z.int().nonnegative(),
});
const block = z.object({
  exercise: drill.optional(),
  min: z.int().min(1).max(180),
  note: z.string(),
  phase: z.string().optional(),
});
const day = z.union([z.literal(""), z.iso.date()]);
export const stockItems = ["balls", "cones", "bibs", "goals"] as const;
const count = z.int().min(0).max(999).optional();
const stock = z.object({
  balls: count,
  cones: count,
  bibs: count,
  goals: count,
});
const attendance = z.object({
  team: z.string(),
  here: z.array(z.string()).max(100),
  /** Squad size on the day, so later changes do not rewrite history. */
  of: z.int().min(0).max(100),
  guests: z.int().min(0).max(40),
});
const team = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(60),
  age: num,
  players: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(40),
        added: z.iso.date().optional(),
        number: z.int().min(1).max(99).optional(),
      }),
    )
    .max(60),
});
const plan = z.object({
  teamId: z.string().optional(),
  // Snapshot of the coaching decision. Fixture changes never rewrite a plan.
  micro: z.object({
    load: z.enum(["low", "medium", "high"]),
    dates: z.array(z.iso.date()).max(2),
  }).optional(),
  attendance: attendance.optional(),
  method: z
    .object({
      focus: z.int().min(0).max(4),
      stage: z.int().min(0).max(2),
      outcome: z.enum(["repeat", "ready"]).optional(),
    })
    .optional(),
  kickoff: z.string().optional(),
  design: z
    .object({
      accent: z.string().regex(/^#[0-9a-f]{6}$/i),
      focus: z.boolean(),
      notes: z.boolean(),
      cue: z.boolean(),
    })
    .optional(),
  club: z.string().optional(),
  coach: z.string().optional(),
  assistant: z.string().optional(),
  id: z.string(),
  title: z.string(),
  team: z.string(),
  date: day,
  age: num,
  players: num,
  time: z.int().min(1).max(360),
  goal: z.string(),
  blocks: z.array(block),
  credit: planCredit.optional(),
  review: z.string(),
  stock: stock.optional(),
});
const listing = z.object({
  id: z.string(),
  author: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(600),
  price: z.int().min(1).max(100000),
  plans: z.array(plan).min(1).max(12),
  published: z.boolean(),
  purchased: z.boolean(),
});
export type Listing = z.infer<typeof listing>;
const schema = z.object({
  retiredTeamNames: z.array(z.string()).optional(),
  /** How the coach signs links. */
  author: signature,
  teams: z.array(team).max(50).optional(),
  market: z.array(listing).optional(),
  reviews: z.array(review).optional(),
  labels: z.array(label).max(24).optional(),
  matches: z.array(match).max(500).optional(),
  folders: z.array(folder).max(50).optional(),
  version: z.literal(2),
  own: z.array(drill),
  favorites: z.array(z.string()),
  plans: z.array(plan),
  templates: z
    .array(z.object({ name: z.string(), view: z.int().min(0).max(4), plan }))
    .optional(),
  log: z.array(plan.extend({ date: z.iso.date() })),
  draft: plan,
});
export type Data = z.infer<typeof schema>;
export type Team = z.infer<typeof team>;
export type Attendance = z.infer<typeof attendance>;
export type Plan = z.infer<typeof plan>;
export const readPlan = (value: unknown): Plan => plan.parse(value);
export type Drill = z.infer<typeof drill>;
export const readDrill = (value: unknown): Drill => drill.parse(value);
export type Piece = z.infer<typeof item> & { altitude?: number };
export const uid = () => crypto.randomUUID();
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tbilisi" }).format(
    new Date(),
  );
export const empty = (): Plan => ({
  id: uid(),
  title: "",
  team: "",
  date: "",
  age: 12,
  players: 12,
  time: 60,
  goal: "",
  blocks: [],
  review: "",
});
export const fresh = (): Data => ({
  version: 2,
  own: [],
  plans: [],
  log: [],
  draft: empty(),
  favorites: [],
});
export function validate(value: unknown) {
  const data = schema.parse(value);
  for (const group of [
    data.own,
    data.plans,
    data.log,
    data.market ?? [],
    data.teams ?? [],
    data.reviews ?? [],
    data.matches ?? [],
    data.folders ?? [],
  ]) {
    if (new Set(group.map((x) => x.id)).size !== group.length)
      throw Error("duplicate");
  }
  return data;
}
type Old = Omit<Drill, "pitch" | "frames" | "level" | "goals"> & {
  level?: number;
  goals?: number;
  team: string;
  opponents: string;
  pass: string;
  run: string;
  markers?: string;
  ball?: string;
  nets?: string;
};
function convert(d: Old) {
  const pieces: Piece[] = [];
  function points(type: Piece["type"], s = "") {
    for (const str of s.split(" ").filter(Boolean)) {
      const [x, y] = str.split(",").map(Number);
      pieces.push({ type, x, y, id: String(pieces.length) });
    }
  }
  points("blue", d.team);
  points("red", d.opponents);
  points("cone", d.markers);
  points("ball", d.ball);
  points("goal", d.nets);
  for (const type of ["pass", "run"] as const)
    for (const path of d[type].split(";").filter(Boolean)) {
      const pts = path.split(" ").map((s) => s.split(",").map(Number));
      for (let i = 1; i < pts.length; i++)
        pieces.push({
          type,
          id: String(pieces.length),
          x: pts[i - 1][0],
          y: pts[i - 1][1],
          x2: pts[i][0],
          y2: pts[i][1],
        });
    }
  return drill.parse({
    ...d,
    level: d.level ?? difficulty[d.id as keyof typeof difficulty],
    goals: d.goals ?? (d.id === "match" ? 2 : 0),
    pitch: "full",
    frames: [pieces],
  });
}
export const base = (drills as Old[]).map(convert);
export function migrate(workspace: string | null, archive: string | null) {
  const { own, log } = readWorkspace(workspace, drills);
  const data = fresh();
  data.own = own.map(convert);
  const lookup = [...base, ...data.own];
  const plans = decode(archive, lookup);
  function upgrade(
    p: Plan & { blocks: { id: string; min: number; note: string }[] },
  ) {
    return {
      ...empty(),
      ...p,
      blocks: p.blocks.map((b: any) => ({
        ...b,
        exercise: lookup.find((d) => d.id === b.id),
      })),
    };
  }
  data.plans = plans.map(upgrade);
  data.log = log.map((e: any) => ({
    ...upgrade(e.plan),
    date: e.day,
    team: e.team,
    review: e.review,
  }));
  return validate(data);
}
export function interpolate(a: Piece[], b: Piece[], t: number) {
  if (t >= 1) return b;
  return a.map((p) => {
    const q = b.find((x) => x.id === p.id);
    if (!q) return p;
    const out = { ...p };
    for (const k of ["x", "y", "x2", "y2"] as const) {
      const start = p[k],
        end = q[k];
      if (start !== undefined && end !== undefined)
        out[k] = start + (end - start) * t;
    }
    /* The head turns the short way round. */
    if (p.look !== undefined && q.look !== undefined)
      out.look =
        (p.look + (((((q.look - p.look) % 360) + 540) % 360) - 180) * t + 360) %
        360;
    return out;
  });
}
export const total = (p: Plan) => p.blocks.reduce((a, b) => a + b.min, 0);
export function completed(p: Plan, mins: number[]) {
  if (
    mins.length !== p.blocks.length ||
    !mins.some(Boolean) ||
    mins.some((n) => !Number.isInteger(n) || n < 0 || n > 180) ||
    !p.date ||
    p.date > today()
  )
    throw Error("invalid");
  return plan.parse({
    ...p,
    id: uid(),
    blocks: p.blocks
      .map((b, i) => ({ ...b, min: mins[i] }))
      .filter((b) => b.min),
  });
}
export function inventory(p: Pick<Plan, 'players' | 'blocks'>) {
  const counts = { balls: 0, bibs: 0, cones: 0, goals: 0, dummy: 0, ladder: 0 };
  for (const { exercise: d } of p.blocks) {
    if (!d) continue;
    for (const k of Object.keys(counts) as (keyof typeof counts)[]) {
      const amount =
        k === "dummy" || k === "ladder"
          ? Math.max(
              ...d.frames.map((f) => f.filter((o) => o.type === k).length),
            )
          : d[k];
      counts[k] = Math.max(counts[k], Math.floor(p.players / d.size) * amount);
    }
  }
  return counts;
}

export type Stock = z.infer<typeof stock>;
export function rescale(mins: number[], target: number) {
  const sum = mins.reduce((a, b) => a + b, 0);
  if (!sum || !mins.length) return mins.slice();
  const raw = mins.map((m) => (m * target) / sum);
  const out = raw.map((r) => Math.max(1, Math.floor(r)));
  let diff = target - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .map(([, i]) => i);
  for (let k = 0; diff > 0; k++, diff--) out[order[k % order.length]]++;
  while (diff < 0) {
    const i = out.indexOf(Math.max(...out));
    if (out[i] <= 1) break;
    out[i]--;
    diff++;
  }
  return out;
}
export function adapt(
  p: Plan,
  change: { players: number; time: number; stock?: Stock },
  suffix = "",
): Plan {
  const mins = rescale(
    p.blocks.map((b) => b.min),
    change.time,
  );
  return plan.parse({
    ...structuredClone(p),
    ...change,
    id: uid(),
    title: (p.title + suffix).trim(),
    blocks: p.blocks.map((b, i) => ({ ...structuredClone(b), min: mins[i] })),
  });
}
export const issues = (d: Drill, p: Plan) => ({
  spare: p.players % d.size,
  age: d.age > p.age,
});
/** Games written for U5–U7 stop suiting players from U9 on. */
export const suits = (d: Drill, age: number) =>
  d.age <= age && !(d.id.startsWith("kids-v1-") && age > 8);
export function alternatives(d: Drill, p: Plan, list: Drill[], limit = 3) {
  return list
    .filter((a) => a.id !== d.id && a.topic === d.topic && suits(a, p.age))
    .filter((a) => {
      const x = issues(a, p);
      return !x.spare && !x.age;
    })
    .sort(
      (a, b) =>
        Math.abs(a.level - d.level) - Math.abs(b.level - d.level) ||
        Math.abs(a.min - d.min) - Math.abs(b.min - d.min),
    )
    .slice(0, limit);
}
/** Only quantities the coach supplied are hard constraints. Omitted is unknown, never zero. */
export function equipmentStatus(p: Pick<Plan, "players" | "blocks" | "stock">) {
  const need = inventory(p);
  const lack = stockItems.flatMap((item) => {
    const have = p.stock?.[item];
    return have !== undefined && need[item] > have
      ? [{ item, need: need[item], have }]
      : [];
  });
  const unknown = stockItems.filter(item => need[item] > 0 && p.stock?.[item] === undefined);
  return { lack, unknown, need };
}
/** One drill on all complete grids. In manual browsing show at least one grid
 * even if the squad is too small; squad validation remains independent. */
export function drillEquipment(d: Drill, p: Pick<Plan, "players" | "stock">) {
  return equipmentStatus({
    players: Math.max(p.players, d.size),
    stock: p.stock,
    blocks: [{ exercise: d, min: d.min, note: "" }],
  });
}
export function shortage(p: Pick<Plan, "players" | "blocks" | "stock">) {
  return equipmentStatus(p).lack;
}
const norm = (s: string) => s.trim().toLowerCase();
export function lastUsed(log: Plan[], id: string, team: string) {
  let any = "",
    mine = "";
  for (const e of log) {
    if (!e.blocks.some((b) => b.exercise?.id === id)) continue;
    if (e.date > any) any = e.date;
    if (team.trim() && norm(e.team) === norm(team) && e.date > mine)
      mine = e.date;
  }
  return { team: mine, any };
}
