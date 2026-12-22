import { z } from "zod";
import { shape } from "./sketch.ts";
import { pitch } from "./calibration.ts";
import { track } from "./track.ts";
export const tags = [
  "Удачно|Good",
  "Ошибка|Mistake",
  "Атака|Attack",
  "Оборона|Defence",
  "Переход|Transition",
  "Стандарт|Set piece",
] as const;
const mark = z.object({
  id: z.string(),
  at: z.number().min(0).max(86400),
  tag: z
    .int()
    .min(0)
    .max(tags.length - 1),
  note: z.string().max(2000),
  /* The coach's own type. `tag` stays as its category. */
  label: z.string().min(1).max(30).optional(),
  /* Player id in the team list; the name is never copied here. */
  player: z.string().optional(),
  /* Drawn over the frame at this moment. */
  draw: z.array(shape).max(60).optional(),
  /* Where the pitch lines are on this frame. */
  pitch: pitch.optional(),
});
const source = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("youtube"),
    video: z.string().regex(/^[\w-]{11}$/),
  }),
  z.object({
    kind: z.literal("file"),
    name: z.string().max(300),
    size: z.int().nonnegative(),
    /* A still frame. A flag, not a third kind, so older builds still open the library. */
    image: z.literal(true).optional(),
  }),
]);
/** A mark type made by the coach, inside one of the built-in categories. */
export const label = z.object({
  name: z.string().trim().min(1).max(30),
  tag: z
    .int()
    .min(0)
    .max(tags.length - 1),
});
export type Label = z.infer<typeof label>;
const second = z.number().min(0).max(86400).optional();
export const review = z.object({
  /* Video seconds when each half starts. */
  kickoff: z.object({ first: second, second }).optional(),
  id: z.string(),
  title: z.string().max(200),
  team: z.string().max(100),
  date: z.union([z.literal(""), z.iso.date()]),
  source,
  marks: z.array(mark).max(1000),
  /* Players followed through the video. */
  tracks: z.array(track).max(22).optional(),
  summary: z.string().max(5000),
});
export type Review = z.infer<typeof review>;
export type Mark = z.infer<typeof mark>;
export type Source = z.infer<typeof source>;

const hosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);
/** Accepts a YouTube link or a bare 11-character id; returns id and start second. */
export function youtube(input: string) {
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return { video: text, start: 0 };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || !hosts.has(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const video =
    url.hostname === "youtu.be"
      ? parts[0]
      : ["shorts", "embed", "live", "v"].includes(parts[0])
        ? parts[1]
        : url.searchParams.get("v");
  if (!video || !/^[\w-]{11}$/.test(video)) return null;
  return {
    video,
    start:
      seconds(
        url.searchParams.get("t") ?? url.searchParams.get("start") ?? "",
      ) ?? 0,
  };
}
/** Parses 75, 75s, 1:15, 01:02:03 or 1h2m3s. */
export function seconds(value: string) {
  const s = value.trim().toLowerCase();
  if (!s) return null;
  if (/^\d+(\.\d+)?s?$/.test(s)) return Math.floor(parseFloat(s));
  if (/^\d+(:[0-5]?\d){1,2}$/.test(s))
    return s.split(":").reduce((a, b) => a * 60 + +b, 0);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
  if (m && (m[1] || m[2] || m[3]))
    return +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0);
  return null;
}
export function clock(total: number) {
  const n = Math.max(0, Math.floor(total)),
    h = Math.floor(n / 3600),
    m = Math.floor((n % 3600) / 60),
    s = n % 60,
    pad = (x: number) => String(x).padStart(2, "0");
  return (h ? h + ":" + pad(m) : String(m)) + ":" + pad(s);
}
export const sorted = (marks: Mark[]) =>
  marks.slice().sort((a, b) => a.at - b.at);
/** Episode window around a mark for sequential review. */
export const episode = (m: Mark, before = 5, after = 8) => ({
  from: Math.max(0, m.at - before),
  to: m.at + after,
});
export const still = (r: Review) =>
  r.source.kind === "file" && !!r.source.image;
export function link(r: Review, m?: Mark) {
  if (r.source.kind !== "youtube") return "";
  return (
    "https://youtu.be/" + r.source.video + (m ? "?t=" + Math.floor(m.at) : "")
  );
}
/** Plain text for the session plan or for messaging a colleague. Plans are
    sent as links, so player names are left out. */
export function digest(
  r: Review,
  t: (s: string) => string,
  only?: number | ((m: Mark) => boolean),
) {
  const marks = sorted(r.marks).filter(
    (m) =>
      only === undefined ||
      (typeof only === "function" ? only(m) : m.tag === only),
  );
  return [
    r.summary.trim(),
    ...marks.map(
      (m) =>
        (still(r) ? "" : clock(m.at) + " · ") +
        (m.label ?? t(tags[m.tag])) +
        (m.note.trim() ? " · " + m.note.trim() : "") +
        (link(r, m) ? " · " + link(r, m) : ""),
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
