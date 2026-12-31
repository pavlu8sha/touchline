import { TeamPlay } from "./TeamPlay";
import { Studio } from "./Studio";
import { ask } from "./ask";
import { Video } from "./Video";
import { Replay } from "./Replay";
import { mirror, formation } from "./board";
import { exportMotion } from "./export";
import { useState, useRef, useEffect } from "react";
import { type Piece, type Drill, uid, types } from "./data";
import { Field, Shirt, Motion } from "./Field";
import { guides } from "./guides.ts";
import { topics, levels } from "../studio/catalog";
import {
  Undo2,
  Plus,
  Play,
  Pause,
  Download,
  Eraser,
  Hand,
  Trash2,
} from "lucide-react";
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
/* Two rows of seven on a phone, so every tool stays visible. */
const palette = [11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
const LINE = 8,
  MOVE = 11,
  ERASE = 12;
function ToolIcon({ tool }: { tool: number }) {
  if (tool === MOVE) return <Hand aria-hidden />;
  if (tool === ERASE) return <Eraser aria-hidden />;
  return (
    <svg
      aria-hidden
      viewBox="-12 -12 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tool < 2 && (
        <g stroke="none">
          <Shirt side={tool ? "red" : "blue"} />
        </g>
      )}
      {tool === 2 && (
        <>
          <circle r="8" fill="white" />
          <circle r="3.4" fill="currentColor" stroke="none" />
        </>
      )}
      {tool === 3 && (
        <>
          <circle r="8" fill="#ff7a1a" stroke="none" />
          <circle r="2.8" fill="white" stroke="none" />
        </>
      )}
      {tool === 4 && <path d="M-10 7V-7H10V7M-10 0H10M-4 -7V7M4 -7V7" />}
      {tool === 5 && (
        <g fill="#ff8a1f" stroke="none">
          <circle cy="-6" r="4.4" />
          <rect x="-6" y="-1" width="12" height="11" rx="3" />
        </g>
      )}
      {tool === 6 && <path d="M-10 -5H10V5H-10ZM-3.5 -5V5M3.5 -5V5" />}
      {tool === 7 && (
        <rect
          x="-9"
          y="-7"
          width="18"
          height="14"
          rx="1"
          fill="#2b874733"
          strokeDasharray="4 3"
        />
      )}
      {tool >= LINE && (
        <path
          d={
            tool === LINE + 2
              ? "M-10 8Q-9 2.5 -6 4.5T-2 1.5T2 -1.5L7 -6"
              : "M-9 7L7 -6"
          }
          strokeDasharray={tool === LINE + 1 ? "5 4" : undefined}
        />
      )}
      {tool >= LINE && <path d="M1 -7H8V0" />}
    </svg>
  );
}
type Sketch = { key: string; d: Drill };
/* Survives closing the board by accident; cleared on save. */
let sketch: Sketch | undefined;
export function Editor({
  source,
  t,
  save,
}: {
  source?: Drill;
  t: T;
  save: (d: Drill, add: boolean) => void;
}) {
  const key = source?.id ?? "";
  const [restored, restore] = useState(() => sketch?.key === key);
  const blank = (): Drill =>
    source
      ? {
          ...source,
          duel: undefined,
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
        };
  const [d, set] = useState<Drill>(() =>
    sketch?.key === key ? sketch.d : blank(),
  );
  const [first] = useState(d);
  useEffect(() => {
    if (d !== first)
      sketch =
        source || d.name || d.frames.some((f) => f.length)
          ? { key, d }
          : undefined;
  }, [d, first, key, source]);
  const [preview3, set3] = useState(false),
    [tool, choose] = useState(0),
    [index, go] = useState(0),
    [playing, play] = useState(false),
    [bend, curve] = useState(0),
    [start, point] = useState<number[]>(),
    [error, warn] = useState("");
  const [grid, showGrid] = useState(false),
    [shape, shapeSet] = useState("2-3-1"),
    [picked, pick] = useState(""),
    [ghost, trail] = useState<number[]>();
  const snapshot = (withSetup = false) => ({
    ...(withSetup
      ? {
          name: d.name,
          topic: d.topic,
          field: d.field,
          bibs: d.bibs,
          goals: d.goals,
        }
      : {}),
    frames: d.frames,
    index,
    tactics: d.tactics,
    tempo: d.tempo,
    cover: d.cover,
  });
  const undo = useRef<ReturnType<typeof snapshot>[]>([]),
    drag = useRef<
      { p: Piece; x: number; y: number; moved?: boolean } | undefined
    >(undefined),
    frame = d.frames[index];
  const redo = useRef<typeof undo.current>([]);
  const remember = (setup = false) => {
    redo.current = [];
    undo.current = [...undo.current.slice(-49), snapshot(setup)];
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
    /* Pieces can be grabbed with any piece tool, lines only with Move. */
    const near = (reach: number, lines: boolean) => {
      const dist = (p: Piece) =>
        Math.min(
          Math.hypot(x - p.x, y - p.y),
          Math.hypot(x - (p.x2 ?? p.x), y - (p.y2 ?? p.y)),
        );
      const p = frame
        .filter((o) => lines || o.x2 === undefined)
        .sort((a, b) => dist(a) - dist(b))[0];
      return p && dist(p) <= reach ? p : undefined;
    };
    if (tool === ERASE) {
      const p = near(14, true);
      if (!p) return;
      remember();
      pick("");
      update(frame.filter((o) => o !== p));
      return;
    }
    const line = tool >= 7 && tool < MOVE;
    const held = line ? undefined : near(tool === MOVE ? 14 : 9, tool === MOVE);
    if (held) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { p: held, x, y };
      pick(held.id);
      return;
    }
    pick("");
    if (tool === MOVE) return;
    if (line) {
      if (start) return finish(x, y);
      e.currentTarget.setPointerCapture(e.pointerId);
      point([x, y]);
      return;
    }
    remember();
    update([...frame, { type: types[tool], id: uid(), x, y }]);
  }
  function finish(x2: number, y2: number) {
    remember();
    update([
      ...frame,
      {
        type: types[tool],
        id: uid(),
        x: start![0],
        y: start![1],
        x2,
        y2,
        bend,
      },
    ]);
    point(undefined);
    trail(undefined);
  }
  function up(e: React.PointerEvent) {
    drag.current = undefined;
    /* A swipe draws the line at once; a tap waits for the second point. */
    if (start && ghost && e.isPrimary) {
      const [x, y] = pos(e);
      if (Math.hypot(x - start[0], y - start[1]) > 12) finish(x, y);
      else trail(undefined);
    }
  }
  function move(e: React.PointerEvent) {
    if (!e.isPrimary) return;
    if (start && e.buttons) return trail(pos(e));
    if (!drag.current) return;
    const { p, x, y } = drag.current,
      [a, b] = pos(e);
    if (!drag.current.moved) {
      if (Math.hypot(a - x, b - y) < 2) return;
      remember();
      drag.current.moved = true;
    }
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
  const held = frame.find((o) => o.id === picked);
  const hint = playing
    ? "Идёт анимация|Playing"
    : tool === ERASE
      ? "Коснитесь того, что нужно стереть|Tap what to erase"
      : tool === MOVE
        ? d.frames.length > 1
          ? "Передвиньте игроков и мяч для этого кадра|Move players and ball for this frame"
          : "Потяните фигуру или линию|Drag a piece or a line"
        : start
          ? "Теперь коснитесь конца|Now tap the end"
          : tool >= 7
            ? "Проведите пальцем по полю|Swipe across the pitch"
            : "Коснитесь поля, фигуру можно тянуть|Tap the pitch, drag to move";
  function field(
    k: "name" | "goal" | "field" | "rules" | "cue" | "easy" | "hard",
    label: string,
  ) {
    return (
      <label>
        {t(label)}
        {k === "rules" ? (
          <textarea
            placeholder={t(
              "Можно коротко: кто где стоит и что делает|Keep it short: who stands where and does what",
            )}
            value={d[k]}
            onChange={(e) => change({ [k]: e.target.value })}
          />
        ) : (
          <input
            required={["name", "field"].includes(k)}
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
          ![d.name, d.field].every((x) => x.trim())
        )
          return warn(
            t(
              !size
                ? "Поставьте на поле хотя бы одного игрока|Place at least one player on the pitch"
                : start
                  ? "Закончите линию на поле|Finish the line on the pitch"
                  : "Проверьте название и поле: на каждом кадре нужны игроки, всего не больше 100|Check the name and field: every frame needs players, 100 at most",
            ),
          );
        sketch = undefined;
        save(
          {
            ...d,
            goal: d.goal.trim() || t(topics[d.topic]),
            rules: d.rules.trim() || t("По схеме|As drawn"),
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
        {restored && (
          <div className="hint">
            <span>
              {t("Вернули незаконченную схему|Unfinished drawing restored")}
            </span>
            <button
              type="button"
              onClick={() => {
                undo.current = [];
                redo.current = [];
                go(0);
                point(undefined);
                pick("");
                set(blank());
                restore(false);
              }}
            >
              {t("Начать заново|Start over")}
            </button>
          </div>
        )}
        <div className="boardTop">
          <select
            aria-label={t("Поле|Pitch")}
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
            aria-label="Undo"
            onClick={() => {
              if (start) return point(undefined);
              pick("");
              const prev = undo.current.pop();
              if (prev) {
                redo.current.push(snapshot(prev.name !== undefined));
                play(false);
                go(prev.index);
                const { index: _, ...patch } = prev;
                change(patch);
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
                undo.current.push(snapshot(next.name !== undefined));
                point(undefined);
                play(false);
                go(next.index);
                const { index: _, ...patch } = next;
                change(patch);
              }
            }}
          >
            <Undo2 style={{ transform: "scaleX(-1)" }} />
          </button>
          <button
            type="button"
            aria-pressed={preview3}
            onClick={() => {
              play(false);
              set3(!preview3);
            }}
          >
            {preview3 ? "2D" : "3D"}
          </button>
        </div>
        {preview3 && <Replay d={d} t={t} />}
        <div
          hidden={preview3}
          className={grid ? "board snapGrid" : "board"}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = undefined;
            trail(undefined);
          }}
        >
          {playing ? (
            <Motion d={d} />
          ) : (
            <Field
              d={d}
              frame={
                start && ghost
                  ? [
                      ...frame,
                      {
                        type: types[tool],
                        id: "ghost",
                        x: start[0],
                        y: start[1],
                        x2: ghost[0],
                        y2: ghost[1],
                        bend,
                      },
                    ]
                  : frame
              }
            />
          )}
          {start && (
            <i
              style={{ left: start[0] / 3 + "%", top: start[1] / 1.5 + "%" }}
            />
          )}
          {held && !playing && (
            <i
              className="ring"
              style={{ left: held.x / 3 + "%", top: held.y / 1.5 + "%" }}
            />
          )}
        </div>
        {!preview3 && (
          <>
            <div className="hint">
              <span>
                <b>
                  {size} {t("игр.|players")}
                </b>{" "}
                {t(hint)}
              </span>
              {held && (
                <button
                  type="button"
                  onClick={() => {
                    remember();
                    update(frame.filter((o) => o !== held));
                    pick("");
                  }}
                >
                  <Trash2 />
                  {t("Удалить фигуру|Delete piece")}
                </button>
              )}
            </div>
            {held && (held.type === "blue" || held.type === "red") && (
              <div className="tools lookTools">
                <button
                  type="button"
                  aria-pressed={held.look !== undefined}
                  onClick={() => {
                    remember();
                    const look =
                      held.look !== undefined
                        ? undefined
                        : held.type === "blue"
                          ? 0
                          : 180;
                    change({
                      frames: d.frames.map((f) =>
                        f.map((o) => (o.id === held.id ? { ...o, look } : o)),
                      ),
                    });
                  }}
                >
                  {t("Обзор игрока|Player's view")}
                  {held.look !== undefined ? " ✓" : ""}
                </button>
                {held.look !== undefined && (
                  <input
                    type="range"
                    aria-label={t("Куда смотрит|Looking direction")}
                    min="0"
                    max="359"
                    step="1"
                    value={held.look}
                    onPointerDown={() => remember()}
                    onChange={(e) =>
                      update(
                        frame.map((o) =>
                          o.id === held.id
                            ? { ...o, look: +e.target.value }
                            : o,
                        ),
                      )
                    }
                  />
                )}
              </div>
            )}
            <div className="palette">
              {palette.map((i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={i === tool}
                  onClick={() => {
                    point(undefined);
                    pick("");
                    choose(i);
                    play(false);
                  }}
                >
                  <ToolIcon tool={i} />
                  {t(names[i])}
                </button>
              ))}
            </div>
          </>
        )}
        {tool >= LINE && tool < MOVE && (
          <label className="bend">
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
        <TeamPlay
          d={d}
          t={t}
          first={() => {
            go(0);
            play(false);
            set3(false);
            choose(MOVE);
            point(undefined);
            pick("");
          }}
          replace={async (patch) => {
            if (
              (d.frames.length > 1 ||
                (patch.frames?.length === 1 && frame.length > 0)) &&
              !(await ask(
                t,
                "Заменить кадры в этой копии? Действие можно отменить.|Replace frames in this copy? You can undo this.",
                "Заменить|Replace",
              ))
            )
              return false;
            remember(true);
            change(patch);
            go(0);
            point(undefined);
            pick("");
            play(false);
            set3(false);
            choose(MOVE);
            warn("");
            return true;
          }}
        />
        <div className="tools frameBar">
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
              change({
                frames: [...d.frames, frame.map(({ motion, ...p }) => p)],
              });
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
          <>
            <Studio
              d={d}
              t={t}
              index={index}
              picked={picked}
              select={pick}
              go={(i) => {
                play(false);
                go(i);
              }}
              apply={(i, p) => {
                remember();
                change({
                  frames: d.frames.map((f, j) =>
                    j === i ? f.map((q) => (q.id === p.id ? p : q)) : f,
                  ),
                });
              }}
            />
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
                {((d.tempo ?? 1.4) * (d.frames.length - 1)).toFixed(1)}{" "}
                {t("с всего|s total")}
              </b>
              <div className="tools">
                {[-1, 1, 0].map((step) => (
                  <button
                    type="button"
                    key={step}
                    disabled={
                      index + step < 0 || index + step >= d.frames.length
                    }
                    onClick={async () => {
                      if (
                        !step &&
                        !(await ask(
                          t,
                          "Удалить текущий кадр?|Delete current frame?",
                          "Удалить|Delete",
                          true,
                        ))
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
          </>
        )}
        <div className="tools guideTools">
          {guides.map((g) => {
            const on = !!d.guides?.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  change({
                    guides: on
                      ? d.guides!.filter((x) => x !== g)
                      : [...(d.guides ?? []), g],
                  })
                }
              >
                {t(
                  g === "thirds"
                    ? "Трети поля|Pitch thirds"
                    : "Коридоры и полуфланги|Lanes and half-spaces",
                )}
                {on ? " ✓" : ""}
              </button>
            );
          })}
        </div>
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
                onClick={async () => {
                  if (
                    frame.some((v) => v.type === side) &&
                    !(await ask(
                      t,
                      "Заменить игроков этого цвета?|Replace players of this colour?",
                      "Заменить|Replace",
                    ))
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
        <details className="workshop">
          <summary>
            {t("Скачать схему и видео|Download diagram and video")}
          </summary>
          <div className="tools">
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
              {t("Схема SVG|Diagram SVG")}
            </button>
            {d.frames.length > 1 && (
              <button type="button" onClick={() => exportMotion(d)}>
                <Download />
                {t("Анимация SVG|Animated SVG")}
              </button>
            )}
          </div>
          {!preview3 && <Video d={d} t={t} />}
        </details>
        {d.frames.length > 1 && (
          <div hidden className="frames">
            {d.frames.map((f, i) => (
              <Field key={i} d={d} frame={f} />
            ))}
          </div>
        )}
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
        <div className="flex actions">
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
