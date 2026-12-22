import type { Drill } from "./data";
import { blobs } from "./blobs.ts";
type T = (s: string) => string;
/** Text read aloud for a drill, in the interface language. */
export function script(d: Drill, t: T) {
  const parts: [string, string][] = [
    ["", t(d.name)],
    ["Цель|Goal", t(d.goal)],
    ["Организация|Setup", t(d.rules)],
    ["Вопрос игрокам|Question for players", t(d.cue)],
    ["Проще|Easier", t(d.easy)],
    ["Сложнее|Harder", t(d.hard)],
  ];
  return parts
    .filter(([, v]) => v.trim())
    .map(([k, v]) => {
      const text = v.trim().replace(/[.!?…]*$/, ".");
      return k ? t(k) + ". " + text : text;
    })
    .join("\n");
}
type V = Pick<
  SpeechSynthesisVoice,
  "lang" | "name" | "localService" | "default"
>;
/** Best voice for the language: exact locale, then language, local before network. */
export function pickVoice<A extends V>(voices: A[], lang: "ru" | "en") {
  const want = lang === "ru" ? "ru-ru" : "en-us",
    norm = (v: V) => v.lang.toLowerCase().replace("_", "-");
  const score = (v: V) =>
    (norm(v) === want ? 4 : norm(v).startsWith(lang) ? 2 : 0) +
    (v.localService ? 1 : 0) +
    (v.default ? 0.5 : 0);
  return voices
    .filter((v) => norm(v).startsWith(lang))
    .sort((a, b) => score(b) - score(a))[0];
}
export const maxRecording = 180;

/** Own recordings live in IndexedDB on this device, keyed by drill id. */
export const clips = blobs("touchline.voice", "clips");
