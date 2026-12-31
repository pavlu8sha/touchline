import { fingerprint, plain, publish, theirs } from "./credit.ts";
import { duelDrill } from "./duel.ts";
import {
  type Drill,
  type Piece,
  type Plan,
  readDrill,
  readPlan,
  types,
  uid,
} from "./data.ts";
/* A whole plan inside a link. It sits after "#", so browsers never send it to
   the server. Catalogue drills travel as an id, own drills in full. */
export const mark = "#plan=";
/** One drill on its own. */
export const drillMark = "#drill=";
/** Telegram cuts messages at 4096 characters. */
export const roomy = 3800;
const longest = 200_000,
  biggest = 2_000_000;
const actions = ["run", "pass", "shot", "carry", "loft"] as const;
type Tuple = (number | null)[];
type Packed = Omit<Drill, "id" | "frames"> & { frames: Tuple[][] };
type Exercise = 0 | [id: string, min: number, cover?: number] | Packed;

const same = (a: Drill, b: Drill) => {
  const core = (d: Drill) =>
    JSON.stringify({ ...readDrill(d), min: 0, cover: undefined });
  return core(a) === core(b);
};
function packDrill(d: Drill, catalogue: Drill[]): Exercise {
  const known = catalogue.find((c) => c.id === d.id);
  if (known && same(known, d))
    return d.cover === undefined ? [d.id, d.min] : [d.id, d.min, d.cover];
  const ids = new Map<string, number>();
  const piece = (o: Piece): Tuple => {
    if (!ids.has(o.id)) ids.set(o.id, ids.size);
    const out: Tuple = [types.indexOf(o.type), ids.get(o.id)!];
    out.push(Math.round(o.x), Math.round(o.y));
    if (o.x2 !== undefined && o.y2 !== undefined)
      out.push(Math.round(o.x2), Math.round(o.y2), Math.round(o.bend ?? 0));
    if (o.motion) {
      if (out.length === 4) out.push(null, null, null);
      const { start, end, curve, action } = o.motion;
      out.push(start, end, curve, actions.indexOf(action));
    }
    if (o.look !== undefined) {
      while (out.length < 11) out.push(null);
      out.push(Math.round(o.look));
    }
    return out;
  };
  const { id: _, frames, credit, ...rest } = d;
  const by = credit && { ...credit, got: undefined };
  return { ...rest, credit: by, frames: frames.map((f) => f.map(piece)) };
}
function unpackDrill(e: Exercise, catalogue: Drill[]): Drill | undefined {
  if (!e) return undefined;
  if (Array.isArray(e)) {
    const known = catalogue.find((c) => c.id === e[0]);
    if (!known) throw Error("unknown drill");
    return readDrill({
      ...known,
      min: e[1],
      ...(e.length > 2 ? { cover: e[2] } : {}),
    });
  }
  const parsed = readDrill({
    ...e,
    id: uid(),
    credit: e.credit && { ...e.credit, got: true },
    frames: e.frames.map((f) =>
      f.map(
        ([type, id, x, y, x2, y2, bend, start, end, curve, action, look]) => ({
          type: types[type!],
          id: String(id),
          x,
          y,
          ...(x2 == null ? {} : { x2, y2, bend }),
          ...(look == null ? {} : { look }),
          ...(start == null
            ? {}
            : { motion: { start, end, curve, action: actions[action!] } }),
        }),
      ),
    ),
  });
  // Compact links renumber piece IDs. Rebuild the roles for calculated scenes.
  return parsed.duel
    ? { ...parsed, frames: duelDrill(parsed.duel, parsed.id).frames }
    : parsed;
}
/** Leaves out the coach's own review, stock list and attendance. */
export function pack(p: Plan, catalogue: Drill[]) {
  const {
    id: _,
    review: __,
    stock: ___,
    attendance: ____,
    teamId: _teamId,
    credit,
    blocks,
    ...rest
  } = p;
  return {
    v: 1,
    ...rest,
    credit: credit && { ...credit, mark: undefined },
    blocks: blocks.map((b) => [
      b.min,
      b.note,
      b.phase ?? "",
      b.exercise ? packDrill(b.exercise, catalogue) : 0,
    ]),
  };
}
export function unpack(value: unknown, catalogue: Drill[]): Plan {
  const { v, blocks, ...rest } = value as ReturnType<typeof pack>;
  if (v !== 1 || !Array.isArray(blocks) || blocks.length > 100)
    throw Error("format");
  const plan = readPlan({
    ...rest,
    id: uid(),
    review: "",
    blocks: blocks.map(([min, note, phase, e]) => {
      const exercise = unpackDrill(e as Exercise, catalogue);
      return {
        min,
        note,
        ...(phase ? { phase } : {}),
        ...(exercise ? { exercise } : {}),
      };
    }),
  });
  delete plan.attendance;
  delete plan.teamId;
  return plan;
}
async function through(
  bytes: Uint8Array<ArrayBuffer>,
  via: CompressionStream | DecompressionStream,
  limit = Infinity,
) {
  const reader = new Blob([bytes]).stream().pipeThrough(via).getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw Error("too big");
    }
    parts.push(value as Uint8Array<ArrayBuffer>);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function squeeze(value: unknown) {
  const bytes = await through(
    new TextEncoder().encode(JSON.stringify(value)),
    new CompressionStream("deflate-raw"),
  );
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
async function expand(code: string): Promise<unknown> {
  if (code.length > longest) throw Error("too long");
  const text = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = await through(
    Uint8Array.from(text, (c) => c.charCodeAt(0)),
    new DecompressionStream("deflate-raw"),
    biggest,
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
/** The plan as it leaves the device: the coach's own drawings carry a name. */
export const sign = (p: Plan, author: string, catalogue: Drill[]): Plan => ({
  ...p,
  credit: publish(
    p.credit,
    author,
    fingerprint(pack({ ...p, credit: undefined }, [])),
  ),
  blocks: p.blocks.map((b) =>
    b.exercise
      ? { ...b, exercise: signDrill(b.exercise, author, catalogue) }
      : b,
  ),
});
export const signDrill = (
  d: Drill,
  author: string,
  catalogue: Drill[],
): Drill =>
  theirs(d) || catalogue.some((c) => c.id === d.id)
    ? d
    : { ...d, credit: { ...(d.credit ?? plain), author } };
export const encode = (p: Plan, catalogue: Drill[]) =>
  squeeze(pack(p, catalogue));
export const decode = async (code: string, catalogue: Drill[]) =>
  unpack(await expand(code), catalogue);
export const encodeDrill = (d: Drill, catalogue: Drill[]) =>
  squeeze({ v: 1, d: packDrill(d, catalogue) });
/** A catalogue drill keeps its id, a drawing gets a new one. */
export async function decodeDrill(code: string, catalogue: Drill[]) {
  const { v, d } = (await expand(code)) as { v: number; d: Exercise };
  const drill = v === 1 ? unpackDrill(d, catalogue) : undefined;
  if (!drill) throw Error("format");
  return drill;
}
