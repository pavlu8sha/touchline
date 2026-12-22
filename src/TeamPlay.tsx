import { playback } from "./spatial";
import { useEffect, useMemo, useRef, useState } from "react";
import { Field } from "./Field";
import { Replay } from "./Replay";
import {
  actions,
  attacks,
  defaults,
  defences,
  formats,
  formation,
  invalid,
  playTeam,
  type Tactics,
} from "./teamEngine";
import type { Drill, Piece } from "./data";
import type { T } from "./Editor";

type Preview = {
  drill: Drill;
  events: ReturnType<typeof playTeam>["events"];
  start: Piece[];
};
export function TeamPlay({
  d,
  t,
  replace,
  first,
}: {
  d: Drill;
  t: T;
  replace: (patch: Partial<Drill>) => Promise<boolean>;
  first: () => void;
}) {
  const [settings, set] = useState<Tactics>(d.tactics ?? defaults);
  const [runs, remember] = useState<Preview[]>([]);
  const [chosen, select] = useState(0),
    [tick, seek] = useState(0),
    [spatial, show] = useState(false);
  const start = d.frames[0];
  const reason = invalid(start);
  const current = runs.filter(
    (r) =>
      r.start === start &&
      r.drill.field === d.field &&
      r.drill.pitch === d.pitch,
  );
  const result = current[chosen];
  const [running, run] = useState(false);
  const clock = useRef(0);
  const replay = useMemo(() => result && playback(result.drill), [result]);
  const [cue, setCue] = useState<{ seconds: number }>();
  const jump = (n: number) => {
    run(false);
    clock.current = n;
    seek(n);
  };
  useEffect(() => {
    if (!running || !replay || spatial) return;
    const start = performance.now() - clock.current * 500;
    let id = 0;
    const next = (now: number) => {
      const time = Math.max(0, (now - start) / 1000);
      clock.current = Math.min(replay.seconds, time) * 2;
      seek(clock.current);
      if (time >= replay.seconds) run(false);
      else id = requestAnimationFrame(next);
    };
    id = requestAnimationFrame(next);
    return () => cancelAnimationFrame(id);
  }, [running, replay, spatial]);
  const count = (type: Piece["type"]) =>
    start.filter((p) => p.type === type).length;
  const title = (blue: number, red: number) =>
    t("Игровая ситуация|Game situation") + " " + blue + " × " + red;
  function preview() {
    const { frames, events } = playTeam(start, d.field, settings);
    const drill = {
      ...d,
      duel: undefined,
      tactics: settings,
      tempo: 0.5,
      frames,
      cover: 0,
      name: d.name.trim() || title(count("blue"), count("red")),
    };
    remember([{ drill, events, start }, ...current.slice(0, 1)]);
    select(0);
    jump(0);
    show(false);
  }
  return (
    <details
      className="teamPlay"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          run(false);
          show(false);
        }
      }}
    >
      <summary>
        {t("Игровые ситуации|Game situations")} · 2×1 / 3×2 / 4×4
      </summary>
      <p>
        {t(
          "Выберите стартовую схему или используйте свой первый кадр. Перетащите игроков и мяч на доске. Синие атакуют вправо, красные влево.|Choose a shape or use your first frame. Drag players and the ball on the board. Blue attack right, red attack left.",
        )}
      </p>
      <div className="tools">
        {formats.map(([blue, red]) => (
          <button
            type="button"
            key={blue}
            onClick={async () => {
              const preset = formation(blue, red);
              const oldTitle = formats.some(([b, r]) => d.name === title(b, r));
              if (
                await replace({
                  frames: [preset],
                  tempo: 0.5,
                  tactics: undefined,
                  cover: 0,
                  ...(!d.name.trim() || oldTitle
                    ? { name: title(blue, red) }
                    : {}),
                  ...(!start.length
                    ? {
                        topic: 5 as const,
                        field: "24 × 18",
                        bibs: red,
                        goals: 2,
                      }
                    : {}),
                })
              ) {
                remember([]);
                set(defaults);
              }
            }}
          >
            {blue}×{red}
          </button>
        ))}
        <button type="button" onClick={first}>
          {t("К старту|Start positions")}
        </button>
      </div>
      {reason ? (
        <p role="status">{t(reason)}</p>
      ) : (
        <>
          <div className="sides">
            {(["blue", "red"] as const).map((side) => (
              <fieldset key={side}>
                <legend>
                  {t(side === "blue" ? "Синие|Blue" : "Красные|Red")} ·{" "}
                  {count(side)}
                </legend>
                {(["attack", "defence"] as const).map((k) => (
                  <label key={k}>
                    {t(
                      k === "attack"
                        ? "С мячом|In possession"
                        : "Без мяча|Out of possession",
                    )}
                    <select
                      aria-label={side + " " + k}
                      value={settings[side][k]}
                      onChange={(e) =>
                        set({
                          ...settings,
                          [side]: { ...settings[side], [k]: e.target.value },
                        })
                      }
                    >
                      {Object.entries(k === "attack" ? attacks : defences).map(
                        ([v, label]) => (
                          <option key={v} value={v}>
                            {t(label)}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                ))}
                <label>
                  {t("Вратарь|Goalkeeper")}
                  <select
                    aria-label={side + " keeper"}
                    value={settings[side].keeper ?? ""}
                    onChange={(e) =>
                      set({
                        ...settings,
                        [side]: {
                          ...settings[side],
                          keeper: e.target.value || undefined,
                        },
                      })
                    }
                  >
                    <option value="">{t("Без вратаря|No keeper")}</option>
                    {start
                      .filter((p) => p.type === side)
                      .map((p, i) => (
                        <option key={p.id} value={p.id}>
                          № {i + 1}
                        </option>
                      ))}
                  </select>
                </label>
                <details>
                  <summary>{t("Профили игроков|Player attributes")}</summary>
                  {start
                    .filter((p) => p.type === side)
                    .map((p, i) => {
                      const profiles = (settings[side].profiles ?? []).filter(
                        (v) =>
                          start.some((q) => q.type === side && q.id === v.id),
                      );
                      const profile = profiles.find((v) => v.id === p.id) ?? {
                        id: p.id,
                        pace: 3,
                        vision: 3,
                        reaction: 3,
                      };
                      return (
                        <details key={p.id}>
                          <summary>№ {i + 1}</summary>
                          {(["pace", "vision", "reaction"] as const).map(
                            (k) => (
                              <label key={k}>
                                {t(
                                  {
                                    pace: "Скорость|Pace",
                                    vision: "Видение поля|Vision",
                                    reaction: "Реакция|Reaction",
                                  }[k],
                                )}{" "}
                                · {profile[k]}/5
                                <input
                                  type="range"
                                  min={1}
                                  max={5}
                                  aria-label={side + " " + (i + 1) + " " + k}
                                  value={profile[k]}
                                  onChange={(e) =>
                                    set({
                                      ...settings,
                                      [side]: {
                                        ...settings[side],
                                        profiles: [
                                          ...profiles.filter(
                                            (v) => v.id !== p.id,
                                          ),
                                          {
                                            ...profile,
                                            [k]: Number(e.target.value),
                                          },
                                        ],
                                      },
                                    })
                                  }
                                />
                              </label>
                            ),
                          )}
                        </details>
                      );
                    })}
                </details>
              </fieldset>
            ))}
          </div>
          <small>
            {t(
              "Вратарь защищает ворота на своей половине. Без ворот цель — перейти лицевую линию. Фишки и стрелки служат ориентирами.|Keepers defend goals in their own half. Without goals, cross the end line. Cones and arrows are visual guides.",
            )}
          </small>
          <div className="tools">
            <select
              aria-label="Play duration"
              value={settings.seconds}
              onChange={(e) =>
                set({
                  ...settings,
                  seconds: +e.target.value as Tactics["seconds"],
                })
              }
            >
              {[6, 10, 14].map((n) => (
                <option key={n} value={n}>
                  {n} {t("с|s")}
                </option>
              ))}
            </select>
            <button type="button" className="lime" onClick={preview}>
              {t("Разыграть|Simulate")}
            </button>
          </div>
          {result && (
            <>
              <div className="tools">
                {current.map((_, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-pressed={chosen === i}
                    onClick={() => {
                      select(i);
                      jump(0);
                      set(current[i].drill.tactics!);
                      show(false);
                    }}
                  >
                    {t(i ? "Предыдущий|Previous" : "Последний|Latest")}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    run(false);
                    if (!spatial)
                      setCue(tick ? { seconds: tick / 2 } : undefined);
                    show(!spatial);
                  }}
                >
                  {spatial ? "2D" : t("Смотреть в 3D|Watch in 3D")}
                </button>
              </div>
              {spatial ? (
                <Replay d={result.drill} t={t} cue={cue} lean />
              ) : (
                <>
                  <Field
                    d={result.drill}
                    frame={replay!.at(tick / 2 / replay!.seconds)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (tick >= result.drill.frames.length - 1) jump(0);
                      run(!running);
                    }}
                  >
                    {t(running ? "Пауза 2D|Pause 2D" : "Смотреть в 2D|Play 2D")}
                  </button>
                  <label>
                    {(tick / 2).toFixed(1)} /{" "}
                    {(result.drill.frames.length - 1) / 2} {t("с|s")}
                    <input
                      type="range"
                      aria-label="Team play frame"
                      min="0"
                      max={result.drill.frames.length - 1}
                      value={tick}
                      step="0.01"
                      onChange={(e) => jump(+e.target.value)}
                    />
                  </label>
                </>
              )}
              <div className="playEvents">
                {result.events.map((e, j) => (
                  <button
                    type="button"
                    key={j}
                    data-side={e.side}
                    aria-pressed={!spatial && tick === e.tick}
                    onClick={() => {
                      jump(e.tick);
                      if (spatial) setCue({ seconds: e.tick / 2 });
                    }}
                  >
                    {e.tick / 2} · {t(actions[e.kind])} ·{" "}
                    {t(e.side === "red" ? "Кр.|R" : "Син.|B")}
                    {e.number}
                  </button>
                ))}
              </div>
              {JSON.stringify(settings) ===
              JSON.stringify(result.drill.tactics) ? (
                <button
                  type="button"
                  className="lime"
                  onClick={async () => {
                    if (
                      await replace({
                        frames: result.drill.frames,
                        tactics: result.drill.tactics,
                        tempo: 0.5,
                        cover: 0,
                        name: result.drill.name,
                        bibs: Math.max(d.bibs, count("red")),
                      })
                    ) {
                      remember([]);
                      show(false);
                    }
                  }}
                >
                  {t("Применить кадры|Apply frames")} ·{" "}
                  {result.drill.frames.length}
                </button>
              ) : (
                <p role="status">
                  {t(
                    "Тактика изменена. Разыграйте ещё раз.|Tactics changed. Simulate again.",
                  )}
                </p>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
