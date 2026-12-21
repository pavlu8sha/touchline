import { Video } from "./Video";
import { Replay } from "./Replay";
import { mirror, formation } from "./board";
import { exportMotion } from "./export";
import { useState, useRef } from "react";
import { type Piece, type Drill, uid, types } from "./data";
import { Field, Motion } from "./Field";
import { topics, levels } from "../studio/catalog";
import { Undo2, Plus, Play, Pause, Download } from "lucide-react";
export type T = (s: string) => string;
const names = [
  "Синие|Blue",
  "Красные|Red",
  "Мяч|Ball",
  "Фишка|Cone",
  "Ворота|Goal",
  "Манекен|Dummy",
  "Лестница|Ladder",
  "Зона|Zone",
  "Пас|Pass",
  "Рывок|Run",
  "Ведение|Dribble",
  "Перенос|Move",
  "Ластик|Erase",
];
export function Editor({
  source,
  t,
  save,
}: {
  source?: Drill;
  t: T;
  save: (d: Drill, add: boolean) => void;
}) {
  const [d, set] = useState<Drill>(() =>
    source
      ? {
          ...source,
          id: uid(),
          name: t(source.name),
          goal: t(source.goal),
          cue: t(source.cue),
          rules: t(source.rules),
          easy: t(source.easy),
          hard: t(source.hard),
        }
      : {
          id: uid(),
          name: "",
          goal: "",
          rules: "",
          cue: "",
          easy: "",
          hard: "",
          topic: 1,
          age: 9,
          level: 1,
          size: 1,
          min: 12,
          pitch: "full",
          field: "20 × 15",
          frames: [[]],
          bibs: 0,
          cones: 0,
          goals: 0,
          balls: 1,
        },
  );
  const [preview3, set3] = useState(false),
    [tool, choose] = useState(0),
    [index, go] = useState(0),
    [playing, play] = useState(false),
    [bend, curve] = useState(0),
    [start, point] = useState<number[]>(),
    [error, warn] = useState("");
  const [grid, showGrid] = useState(false),
    [shape, shapeSet] = useState("2-3-1");
  const undo = useRef<{ frames: Piece[][]; index: number }[]>([]),
    drag = useRef<{ p: Piece; x: number; y: number } | undefined>(undefined),
    frame = d.frames[index];
  const redo = useRef<typeof undo.current>([]);
  const remember = () => {
    redo.current = [];
    undo.current = [...undo.current.slice(-49), { frames: d.frames, index }];
  };
  const change = (patch: Partial<Drill>) => set((v) => ({ ...v, ...patch }));
  function update(next: Piece[]) {
    change({ frames: d.frames.map((f, i) => (i === index ? next : f)) });
  }
  const pos = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const snap = (n: number) =>
      grid ? Math.round(n / 10) * 10 : Math.round(n);
    return [
      Math.min(294, Math.max(6, snap((300 * (e.clientX - r.left)) / r.width))),
      Math.min(144, Math.max(6, snap((150 * (e.clientY - r.top)) / r.height))),
    ];
  };
  function down(e: React.PointerEvent) {
    if (!e.isPrimary || playing) return;
    const [x, y] = pos(e);
    if (tool >= 11) {
      const dist = (p: Piece) =>
        Math.min(
          Math.hypot(x - p.x, y - p.y),
          Math.hypot(x - (p.x2 ?? p.x), y - (p.y2 ?? p.y)),
        );
      const p = [...frame].sort((a, b) => dist(a) - dist(b))[0];
      if (!p || dist(p) > 14) return;
      remember();
      if (tool === 12) update(frame.filter((a) => a !== p));
      else {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { p, x, y };
      }
      return;
    }
    if (tool >= 7 && !start) {
      point([x, y]);
      return;
    }
    remember();
    update([
      ...frame,
      {
        type: types[tool],
        id: uid(),
        ...(start
          ? { x: start[0], y: start[1], x2: x, y2: y, bend }
          : { x, y }),
      },
    ]);
    point(undefined);
  }
  function move(e: React.PointerEvent) {
    if (!drag.current || !e.isPrimary) return;
    const { p, x, y } = drag.current,
      [a, b] = pos(e);
    const dx = Math.min(
        300 - Math.max(p.x, p.x2 ?? p.x),
        Math.max(-Math.min(p.x, p.x2 ?? p.x), a - x),
      ),
      dy = Math.min(
        150 - Math.max(p.y, p.y2 ?? p.y),
        Math.max(-Math.min(p.y, p.y2 ?? p.y), b - y),
      );
    update(
      frame.map((o) =>
        o.id !== p.id
          ? o
          : {
              ...p,
              x: p.x + dx,
              y: p.y + dy,
              ...(p.x2 === undefined ? {} : { x2: p.x2 + dx, y2: p.y2! + dy }),
            },
      ),
    );
  }
  const howMany = (...k: string[]) =>
      Math.max(
        ...d.frames.map((f) => f.filter((p) => k.includes(p.type)).length),
      ),
    size = howMany("blue", "red");
  const [add, mode] = useState(false);
  function field(
    k: "name" | "goal" | "field" | "rules" | "cue" | "easy" | "hard",
    label: string,
  ) {
    return (
      <label>
        {t(label)}
        {k === "rules" ? (
          <textarea
            required
            value={d[k]}
            onChange={(e) => change({ [k]: e.target.value })}
          />
        ) : (
          <input
            required={["name", "goal", "field"].includes(k)}
            value={d[k]}
            onChange={(e) => change({ [k]: e.target.value })}
          />
        )}
      </label>
    );
  }
  return (
    <form
      className="editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          !size ||
          size > 100 ||
          d.frames.some(
            (f) =>
              !f.some((o) => o.type === "red" || o.type === "blue") ||
              f.length > 500,
          ) ||
          start ||
          ![d.name, d.goal, d.rules, d.field].every((x) => x.trim())
        )
          return warn(
            t(
              "Проверьте текст, закончите линию и укажите 1–100 игроков|Check text, finish the line and place 1–100 players",
            ),
          );
        save(
          {
            ...d,
            cover: index,
            size,
            balls: Math.max(d.balls, howMany("ball")),
            goals: Math.max(d.goals, howMany("goal")),
            cones: Math.max(d.cones, howMany("cone")),
          },
          add,
        );
      }}
    >
      <section>
        <div className="flex">
          <select
            value={d.pitch}
            onChange={(e) =>
              change({ pitch: e.target.value as Drill["pitch"] })
            }
          >
            {["full", "half", "blank"].map((v, i) => (
              <option key={v} value={v}>
                {t(
                  [
                    "Полное поле|Full pitch",
                    "Половина|Half pitch",
                    "Площадка|Grid",
                  ][i],
                )}
              </option>
            ))}
          </select>
          <button
            type="button"
            title="SVG"
            onClick={() => {
              const svg = document.querySelector(".board svg");
              if (!svg) return;
              const a = document.createElement("a");
              a.href =
                "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(
                  svg.outerHTML.replace(
                    "<svg ",
                    '<svg xmlns="http://www.w3.org/2000/svg" ',
                  ),
                );
              a.download = "touchline.svg";
              a.click();
            }}
          >
            <Download />
            SVG
          </button>
          <button
            type="button"
            aria-label="Undo"
            onClick={() => {
              if (start) return point(undefined);
              const prev = undo.current.pop();
              if (prev) {
                redo.current.push({ frames: d.frames, index });
                play(false);
                go(prev.index);
                change({ frames: prev.frames });
              }
            }}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!redo.current.length}
            onClick={() => {
              const next = redo.current.pop();
              if (next) {
                undo.current.push({ frames: d.frames, index });
                point(undefined);
                play(false);
                go(next.index);
                change({ frames: next.frames });
              }
            }}
          >
            <Undo2 style={{ transform: "scaleX(-1)" }} />
          </button>
        </div>
        <div className="tools">
          {names.map((name, i) => (
            <button
              type="button"
              key={name}
              className={i === tool ? "active" : ""}
              onClick={() => {
                point(undefined);
                choose(i);
                play(false);
              }}
            >
              {t(name)}
            </button>
          ))}
        </div>
        {tool >= 8 && tool <= 10 && (
          <label>
            {t("Изгиб|Curve")}{" "}
            <input
              type="range"
              min="-65"
              max="65"
              value={bend}
              onChange={(e) => curve(+e.target.value)}
            />
          </label>
        )}
        <details className="workshop">
          <summary>{t("Расстановка и сетка|Formations and grid")}</summary>
          <div className="tools">
            <button
              type="button"
              aria-pressed={grid}
              onClick={() => showGrid(!grid)}
            >
              {t("Привязка к сетке|Snap to grid")} {grid ? "✓" : ""}
            </button>
            {[true, false].map((h) => (
              <button
                key={String(h)}
                disabled={playing}
                type="button"
                onClick={() => {
                  remember();
                  point(undefined);
                  change({ frames: d.frames.map((f) => mirror(f, h)) });
                }}
              >
                {h ? "↔" : "↕"} {t("Все кадры|All frames")}
              </button>
            ))}
            <select
              aria-label="Formation"
              value={shape}
              onChange={(e) => shapeSet(e.target.value)}
            >
              {[
                "1-2",
                "2-2",
                "2-3-1",
                "3-2-3",
                "4-3-3",
                "4-4-2",
                "3-5-2",
                "4-2-3-1",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            {(["blue", "red"] as const).map((side) => (
              <button
                key={side}
                type="button"
                disabled={playing || d.frames.length > 1 || frame.length > 489}
                onClick={() => {
                  if (
                    frame.some((v) => v.type === side) &&
                    !confirm(
                      t(
                        "Заменить игроков этого цвета?|Replace players of this colour?",
                      ),
                    )
                  )
                    return;
                  remember();
                  point(undefined);
                  update([
                    ...frame.filter((v) => v.type !== side),
                    ...formation(shape, side),
                  ]);
                }}
              >
                {side === "blue"
                  ? t("Расставить синих|Place blue team")
                  : t("Расставить красных|Place red team")}
              </button>
            ))}
          </div>
          <small>
            {t(
              "Расставьте команды до добавления второго кадра. Отражение действует на всю анимацию.|Set formations before adding a second frame. Mirroring affects the whole animation.",
            )}
          </small>
        </details>
        <button
          type="button"
          onClick={() => {
            play(false);
            set3(!preview3);
          }}
        >
          {preview3 ? "2D" : "3D"}
        </button>
        {!preview3 && <Video d={d} t={t} />}
        {preview3 && <Replay d={d} t={t} />}
        <div
          className={grid ? "board snapGrid" : "board"}
          onPointerDown={down}
          onPointerMove={move}
          onLostPointerCapture={() => (drag.current = undefined)}
        >
          {playing ? <Motion d={d} /> : <Field d={d} frame={frame} />}
          {start && (
            <i
              style={{ left: start[0] / 3 + "%", top: start[1] / 1.5 + "%" }}
            />
          )}
        </div>
        <p>
          {size} {t("игр.|players")} ·{" "}
          {t(
            tool === 11
              ? "Потяните за фигуру или конец линии|Drag a piece or line endpoint"
              : start
                ? "Укажите конец|Select end"
                : tool >= 7 && tool <= 10
                  ? "Укажите начало|Select start"
                  : "Коснитесь поля|Tap the pitch",
          )}
        </p>
        <div className="tools">
          {d.frames.map((_, i) => (
            <button
              type="button"
              key={i}
              className={i === index ? "active" : ""}
              onClick={() => {
                go(i);
                play(false);
                point(undefined);
              }}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            disabled={
              !frame.some((o) => o.type === "blue" || o.type === "red") ||
              d.frames.length >= 60
            }
            onClick={() => {
              remember();
              point(undefined);
              play(false);
              change({ frames: [...d.frames, frame] });
              go(d.frames.length);
              choose(11);
            }}
          >
            <Plus />
            {t("Кадр|Frame")}
          </button>
          {d.frames.length > 1 && (
            <button
              type="button"
              className="lime"
              onClick={() => play(!playing)}
            >
              {playing ? <Pause /> : <Play />}
              {t("Анимация|Animation")}
            </button>
          )}
        </div>
        {d.frames.length > 1 && (
          <div className="timeline">
            <label>
              {t("Секунд на кадр|Seconds per frame")}
              <input
                type="range"
                min="0.4"
                max="5"
                step="0.1"
                value={d.tempo ?? 1.4}
                onChange={(e) => change({ tempo: +e.target.value })}
              />
            </label>
            <b>
              {(d.tempo ?? 1.4).toFixed(1)} ·{" "}
              {((d.tempo ?? 1.4) * d.frames.length).toFixed(1)}{" "}
              {t("с всего|s total")}
            </b>
            <div className="tools">
              {[-1, 1, 0].map((step) => (
                <button
                  type="button"
                  key={step}
                  disabled={index + step < 0 || index + step >= d.frames.length}
                  onClick={() => {
                    if (
                      !step &&
                      !confirm(t("Удалить текущий кадр?|Delete current frame?"))
                    )
                      return;
                    remember();
                    point(undefined);
                    play(false);
                    const frames = d.frames.slice();
                    const [cur] = frames.splice(index, 1);
                    if (step) frames.splice(index + step, 0, cur);
                    go(Math.min(index + step, frames.length - 1));
                    change({ frames });
                  }}
                >
                  {t(
                    step === 0
                      ? "Удалить кадр|Delete frame"
                      : step < 0
                        ? "← Раньше|← Earlier"
                        : "Позже →|Later →",
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
        {d.frames.length > 1 && (
          <>
            <button type="button" onClick={() => exportMotion(d)}>
              <Download />
              {t("Анимация SVG|Animated SVG")}
            </button>
            <div hidden className="frames">
              {d.frames.map((f, i) => (
                <Field key={i} d={d} frame={f} />
              ))}
            </div>
          </>
        )}
        <p>
          {t(
            "Добавьте кадр и переместите игроков и мяч. Сохраняйте одинаковый состав между кадрами.|Add a frame and move players and ball. Keep the same squad between frames.",
          )}
        </p>
      </section>
      <section>
        {field("name", "Название|Name")}
        {field("goal", "Цель|Goal")}
        {field("rules", "Организация и правила|Setup and rules")}
        <div className="pair">
          {field("field", "Поле, м|Field, m")}
          {(["age", "min", "bibs", "balls", "cones", "goals"] as const).map(
            (k, i) => (
              <label key={k}>
                {t(
                  [
                    "Возраст от|Min age",
                    "Минут|Minutes",
                    "Манишки|Bibs",
                    "Мячи|Balls",
                    "Фишки|Cones",
                    "Ворота|Goals",
                  ][i],
                )}
                <input
                  required={i < 2}
                  type="number"
                  value={d[k] || ""}
                  min={i < 2 ? 1 : 0}
                  max={i === 1 ? 180 : 100}
                  onChange={(e) => change({ [k]: +e.target.value })}
                  {...(i >= 2 ? { placeholder: "0" } : {})}
                />
              </label>
            ),
          )}
        </div>
        <div className="pair">
          {(["topic", "level"] as const).map((k) => (
            <label key={k}>
              {t(k === "level" ? "Сложность|Difficulty" : "Тема|Topic")}
              <select
                value={d[k]}
                onChange={(e) => change({ [k]: +e.target.value })}
              >
                {(k === "level" ? levels : topics).slice(1).map((n, i) => (
                  <option key={i} value={i + 1}>
                    {t(n)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <details>
          <summary>{t("Тренерские подсказки|Coaching cues")}</summary>
          {field("cue", "Вопрос|Question")}
          {field("easy", "Проще|Easier")}
          {field("hard", "Сложнее|Harder")}
        </details>
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          <button onClick={() => mode(false)}>
            {t("В каталог|Save to library")}
          </button>
          <button className="lime" onClick={() => mode(true)}>
            {t("В каталог и план|Save and use")}
          </button>
        </div>
      </section>
    </form>
  );
}
