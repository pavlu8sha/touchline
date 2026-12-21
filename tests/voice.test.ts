import test from "node:test";
import assert from "node:assert/strict";
import { script, pickVoice } from "../src/voice.ts";
import { base } from "../src/data.ts";
test("script reads the drill card in the chosen language", () => {
  const d = { ...base[0], cue: "", hard: "Два касания|Two touches" };
  const ru = script(d, (s) => s.split("|")[0]);
  const en = script(d, (s) => s.split("|")[1] ?? s);
  assert.ok(ru.startsWith(d.name.split("|")[0]));
  assert.match(ru, /\nЦель\. /);
  assert.match(en, /\nHarder\. Two touches\.$/);
  assert.ok(!/Вопрос|Question/.test(ru + en));
  assert.ok(!/[.]{2}/.test(ru));
});
test("voice choice prefers exact locale and on-device voices", () => {
  const voices = [
    { name: "Net en", lang: "en-GB", localService: false, default: true },
    { name: "Local US", lang: "en_US", localService: true, default: false },
    { name: "Ru net", lang: "ru-RU", localService: false, default: false },
    { name: "De", lang: "de-DE", localService: true, default: false },
  ];
  assert.equal(pickVoice(voices, "en")?.name, "Local US");
  assert.equal(pickVoice(voices, "ru")?.name, "Ru net");
  assert.equal(pickVoice(voices.slice(3), "ru"), undefined);
});
