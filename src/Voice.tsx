import { ask } from "./ask";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Volume2, Download } from "lucide-react";
import type { Drill } from "./data";
import type { T } from "./Editor";
import { clips, maxRecording, pickVoice, script } from "./voice";

function useVoices() {
  const [voices, set] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => set(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  return voices;
}

export function Voice({ d, t, en }: { d: Drill; t: T; en: boolean }) {
  const voices = useVoices(),
    voice = pickVoice(voices, en ? "en" : "ru"),
    [speaking, speak] = useState(false),
    [rate, setRate] = useState(1),
    [clip, setClip] = useState<Blob>(),
    [url, setUrl] = useState(""),
    [recording, record] = useState(0),
    [error, warn] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  useEffect(() => {
    let live = true;
    setClip(undefined);
    clips
      .get(d.id)
      .then((b) => live && setClip(b))
      .catch(() => {});
    return () => {
      live = false;
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      rec.current?.state === "recording" && rec.current.stop();
    };
  }, [d.id]);
  useEffect(() => {
    if (!clip) return setUrl("");
    const u = URL.createObjectURL(clip);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [clip]);
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => {
      record((n) => {
        if (n >= maxRecording) rec.current?.stop();
        return n + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [!!recording]);

  function say() {
    if (speaking) {
      speechSynthesis.cancel();
      return speak(false);
    }
    const u = new SpeechSynthesisUtterance(script(d, t));
    u.lang = voice!.lang;
    u.voice = voice!;
    u.rate = rate;
    u.onend = u.onerror = () => speak(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    speak(true);
  }
  async function start() {
    warn("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream),
        parts: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        record(0);
        const blob = new Blob(parts, { type: r.mimeType || "audio/webm" });
        if (!blob.size) return;
        clips
          .put(d.id, blob)
          .then(() => setClip(blob))
          .catch(() =>
            warn(
              t(
                "Не удалось сохранить запись в браузере|Could not save the recording in this browser",
              ),
            ),
          );
      };
      rec.current = r;
      r.start(1000);
      record(1);
    } catch {
      warn(
        t(
          "Нет доступа к микрофону. Разрешите его в настройках браузера.|No microphone access. Allow it in browser settings.",
        ),
      );
    }
  }
  const canRecord =
    typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices;
  return (
    <section className="voice">
      <b>{t("Озвучка|Voice-over")}</b>
      <div className="tools">
        {voice ? (
          <>
            <button onClick={say}>
              {speaking ? <Square /> : <Volume2 />}
              {speaking ? t("Стоп|Stop") : t("Голос приложения|App voice")}
            </button>
            <select
              aria-label={t("Скорость речи|Speech rate")}
              value={rate}
              onChange={(e) => setRate(+e.target.value)}
            >
              {[0.8, 1, 1.2].map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
          </>
        ) : (
          <small>
            {t(
              "На этом устройстве нет голоса для русского языка|No English voice on this device",
            )}
          </small>
        )}
        {canRecord &&
          (recording ? (
            <button className="lime" onClick={() => rec.current?.stop()}>
              <Square />
              {t("Остановить запись|Stop recording")} · {recording - 1}/
              {maxRecording} {t("с|s")}
            </button>
          ) : (
            <button onClick={start}>
              <Mic />
              {clip
                ? t("Перезаписать свою|Re-record mine")
                : t("Записать свою|Record mine")}
            </button>
          ))}
      </div>
      {url && (
        <div className="tools">
          <audio
            controls
            src={url}
            aria-label={t("Моя озвучка|My voice-over")}
          />
          <a
            href={url}
            download={"Touchline-" + d.id + ".webm"}
            aria-label={t("Скачать запись|Download recording")}
          >
            <Download />
          </a>
          <button
            aria-label={t("Удалить запись|Delete recording")}
            onClick={async () =>
              (await ask(
                t,
                "Удалить свою озвучку?|Delete your voice-over?",
                "Удалить|Delete",
                true,
              )) && clips.remove(d.id).then(() => setClip(undefined))
            }
          >
            <Trash2 />
          </button>
        </div>
      )}
      {error && <small className="warn">{error}</small>}
      <small>
        {t(
          "Запись хранится только в этом браузере и не входит в JSON-копию. Не записывайте голоса детей.|Recordings stay in this browser and are not in the JSON backup. Do not record children.",
        )}
      </small>
    </section>
  );
}
