import type { Drill } from "./data";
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

const db = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("touchline.voice", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("clips");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
async function tx<R>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<R>,
) {
  const base = await db();
  return new Promise<R>((resolve, reject) => {
    const req = run(base.transaction("clips", mode).objectStore("clips"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).finally(() => base.close());
}
/** Own recordings live in IndexedDB on this device, keyed by drill id. */
export const clips = {
  get: (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id)),
  put: (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id)),
  remove: (id: string) => tx("readwrite", (s) => s.delete(id)),
};
