import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { T } from "./Editor";
import { ask } from "./ask";
import { Field, Motion } from "./Field";
import { Replay } from "./Replay";
import {
  type Live,
  clock,
  elapsed,
  extend,
  go,
  pause,
  resume,
} from "./live.ts";
let audio: AudioContext | undefined;
/** Browsers allow sound only after a tap, so call this from one. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* No sound on this device; the colour change still shows. */
  }
}
function whistle() {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio) return;
  for (const at of [0, 0.35]) {
    const tone = audio.createOscillator(),
      gain = audio.createGain(),
      from = audio.currentTime + at;
    tone.type = "square";
    tone.frequency.value = 2100;
    gain.gain.setValueAtTime(0.25, from);
    gain.gain.exponentialRampToValueAtTime(0.001, from + 0.28);
    tone.connect(gain).connect(audio.destination);
    tone.start(from);
    tone.stop(from + 0.3);
  }
}
export function Session({
  live,
  change,
  finish,
  discard,
  t,
}: {
  live: Live;
  change: (l: Live) => void;
  finish: () => void;
  discard: () => void;
  t: T;
}) {
  const [now, tick] = useState(Date.now),
    [spatial, deepen] = useState(false);
  const running = live.since !== null;
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(id);
  }, [live]);
  /* Keep the screen on while the clock runs. */
  useEffect(() => {
    if (!running || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      gone = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (l) => {
          if (gone) void l.release();
          else lock = l;
        },
        () => {},
      );
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [running]);
  const { blocks } = live.plan,
    b = blocks[live.index],
    d = b.exercise,
    next = blocks[live.index + 1],
    left = b.min * 60_000 - elapsed(live, now),
    over = left <= 0;
  const title = (x: typeof b) =>
    x.exercise ? t(x.exercise.name) : x.phase || x.note || t("Пауза|Break");
  /* Whistle once, at the moment time runs out, not when opening late. */
  const before = useRef({ index: live.index, over });
  useEffect(() => {
    const was = before.current;
    if (running && over && was.index === live.index && !was.over) whistle();
    before.current = { index: live.index, over };
  }, [over, running, live.index]);
  const move = (i: number) => {
    unlockSound();
    change(go(live, i, Date.now()));
  };
  return (
    <div className="session">
      <div className="course" aria-hidden="true">
        {blocks.map((x, i) => (
          <i
            key={i}
            style={{ flexGrow: x.min }}
            className={i < live.index ? "past" : i === live.index ? "here" : ""}
          />
        ))}
      </div>
      <p className="stage">
        {live.index + 1} / {blocks.length}
        {d && b.phase ? " · " + b.phase : ""}
      </p>
      <h2>{title(b)}</h2>
      <div className={over ? "clock over" : "clock"}>
        <b role="timer">
          {over ? "+" : ""}
          {clock(over ? left : left + 999)}
        </b>
        <button onClick={() => change(extend(live, 1))}>
          {t("+1 мин|+1 min")}
        </button>
      </div>
      <p className="over" role="status">
        {over && running
          ? next
            ? t("Время блока вышло|Block time is up")
            : t("Занятие подошло к концу|Session time is up")
          : !running
            ? t("Пауза|Paused")
            : ""}
      </p>
      {d && (
        <div className="switch">
          <button
            className={spatial ? "" : "active"}
            onClick={() => deepen(false)}
          >
            2D
          </button>
          <button
            className={spatial ? "active" : ""}
            onClick={() => deepen(true)}
          >
            3D
          </button>
        </div>
      )}
      {d &&
        (spatial ? (
          <Replay key={live.index} d={d} t={t} lean />
        ) : d.frames.length > 1 && running ? (
          <Motion d={d} />
        ) : (
          <Field d={d} frame={d.frames[d.cover ?? 0]} />
        ))}
      {d && (
        <>
          <p>{t(d.rules)}</p>
          {d.cue && <p className="ask">{t(d.cue)}</p>}
          {(d.easy || d.hard) && (
            <dl className="points">
              {[
                ["Проще|Easier", d.easy],
                ["Сложнее|Harder", d.hard],
              ].map(
                ([k, v]) =>
                  v && (
                    <div key={k}>
                      <dt>{t(k)}</dt>
                      <dd>{t(v)}</dd>
                    </div>
                  ),
              )}
            </dl>
          )}
        </>
      )}
      {b.note && (d || b.phase) && <p className="note">{b.note}</p>}
      <div className="flex early">
        {next && (
          <button className="discard" onClick={finish}>
            {t("Закончить раньше|Finish early")}
          </button>
        )}
        <button
          className="discard"
          onClick={async () => {
            if (
              await ask(
                t,
                "Сбросить тренировку? Время не попадёт в журнал.|Discard this session? Its time will not be logged.",
                "Сбросить|Discard",
                true,
              )
            )
              discard();
          }}
        >
          {t("Сбросить тренировку|Discard session")}
        </button>
      </div>
      <div className="actions">
        <small>
          {next
            ? t("Дальше|Next") +
              ": " +
              title(next) +
              " · " +
              next.min +
              " " +
              t("мин|min")
            : t("Последний блок|Last block")}
        </small>
        <div className="controls">
          <button
            aria-label={t("Предыдущий блок|Previous block")}
            disabled={!live.index}
            onClick={() => move(live.index - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            onClick={() => {
              unlockSound();
              const at = Date.now();
              change(running ? pause(live, at) : resume(live, at));
            }}
          >
            {running ? <Pause /> : <Play />}
            {running ? t("Пауза|Pause") : t("Продолжить|Resume")}
          </button>
          {next ? (
            <button className="lime" onClick={() => move(live.index + 1)}>
              {t("Следующий|Next")}
              <ChevronRight />
            </button>
          ) : (
            <button className="lime" onClick={finish}>
              {t("Завершить|Finish")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
