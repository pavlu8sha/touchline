import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Trash2 } from "lucide-react";
import type { T } from "./Editor";
import type { Point, Shape } from "./sketch";
import {
  emptyPitch,
  fit,
  full,
  isPlayer,
  ready,
  side,
  spots,
  toBoard,
  type Pitch,
} from "./calibration";
import type { Piece } from "./data";

/** Matching the frame with the pitch: pick a place here, then show it there. */
export function useMatching({
  id,
  value,
  shapes,
  previous,
  change,
  close,
  send,
  t,
}: {
  id: string;
  value?: Pitch;
  shapes: Shape[];
  previous?: Pitch;
  change: (p: Pitch) => void;
  close: () => void;
  /* Without it only the pitch is matched, no players go to the board. */
  send?: (pieces: Piece[], p: Pitch) => void;
  t: T;
}) {
  const [spot, pick] = useState(-1);
  useEffect(() => pick(-1), [id]);
  const p = value ?? emptyPitch(),
    f = fit(p),
    [L, W] = full,
    number = (i: number) => p.points.findIndex((q) => q.spot === i) + 1;
  const { pieces, lost } = ready(f)
    ? toBoard(shapes, p, f)
    : { pieces: [], lost: 0 };
  const players = shapes.filter(isPlayer);
  const aim = {
    pins: p.points.map((q, i) => ({
      at: q.at as Point,
      label: String(i + 1),
      now: q.spot === spot,
    })),
    tap(at: Point) {
      if (spot < 0) return;
      change({
        ...p,
        points: number(spot)
          ? p.points.map((q) => (q.spot === spot ? { spot, at } : q))
          : [...p.points, { spot, at }],
      });
      pick(-1);
    },
  };
  const status =
    spot >= 0
      ? t("Теперь покажите на кадре|Now show it on the frame") +
        ": " +
        t(spots[spot][0])
      : f === "few"
        ? t(
            "Нажмите точку на схеме, затем то же место на кадре. Нужно ещё точек|Press a point on the diagram, then the same place on the frame. Points still needed",
          ) +
          ": " +
          (4 - p.points.length)
        : f === "line"
          ? t(
              "Точки лежат почти на одной линии. Добавьте точку в стороне.|The points are almost on one line. Add one further away.",
            )
          : f === "mixed"
            ? t(
                "Точки не сходятся. Похоже, какие-то перепутаны местами.|The points do not match. Some are probably swapped.",
              )
            : f.error > 3
              ? t("Точки расходятся, до|The points disagree by up to") +
                " " +
                f.error.toFixed(0) +
                " " +
                t(
                  "м. Поправьте их или размер поля.|m. Correct them or the pitch size.",
                )
              : t(
                  send
                    ? "Поле найдено. Проверьте игроков на схеме.|Pitch found. Check the players on the diagram."
                    : "Поле найдено. Жёлтые линии должны лечь на разметку.|Pitch found. The yellow lines should lie on the pitch lines.",
                );
  const bad =
    spot < 0 && (f === "line" || f === "mixed" || (ready(f) && f.error > 3));
  const size = (key: "length" | "width", label: string, max: number) => (
    <label>
      {t(label)}
      <input
        key={id + key + p[key]}
        type="number"
        inputMode="decimal"
        defaultValue={p[key]}
        min={key === "length" ? 15 : 10}
        max={max}
        onBlur={(e) => {
          const n = e.target.valueAsNumber,
            min = key === "length" ? 15 : 10;
          if (Number.isFinite(n) && n >= min && n <= max) {
            if (n !== p[key]) change({ ...p, [key]: n });
          } else e.target.value = String(p[key]);
        }}
      />
    </label>
  );
  const panel = (
    <div className="matching">
      <p className={bad ? "warn" : ""} role="status">
        {status}
      </p>
      <svg
        viewBox={`-6 -6 ${L + 12} ${W + 12}`}
        className="plan"
        role="group"
        aria-label={t("Точки поля|Pitch points")}
        onPointerDown={(e) => {
          const m = e.currentTarget.getScreenCTM()!.inverse(),
            q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
          /* The nearest point, so a finger does not have to be exact. */
          const near = spots
            .map(([, x, y], i) => ({ i, d: Math.hypot(x - q.x, y - q.y) }))
            .sort((a, b) => a.d - b.d)[0];
          if (near.d < 8) pick(near.i === spot ? -1 : near.i);
        }}
      >
        <rect x="-6" y="-6" width={L + 12} height={W + 12} fill="#2b8747" />
        <g fill="none" stroke="#ffffffb0" strokeWidth=".5">
          <rect width={L} height={W} />
          <path
            d={`M${L / 2} 0V${W}M0 13.84H16.5V54.16H0M0 24.84H5.5V43.16H0M${L} 13.84H88.5V54.16H${L}M${L} 24.84H99.5V43.16H${L}`}
          />
          <circle cx={L / 2} cy={W / 2} r="9.15" />
        </g>
        {ready(f) &&
          shapes.filter(isPlayer).map((s) => {
            const at = f.map(s.points[0]);
            if (!at) return null;
            const x = (at[0] / p.length) * L,
              y = (at[1] / p.width) * W;
            return x < -6 || x > L + 6 || y < -6 || y > W + 6 ? null : (
              <circle
                key={s.id}
                className="who"
                cx={x}
                cy={y}
                r="2.6"
                fill={side(s) === "red" ? "#f04a23" : "#1b4fc4"}
                stroke="white"
                strokeWidth=".6"
              />
            );
          })}
        {spots.map(([label, x, y], i) => (
          <g
            key={i}
            transform={`translate(${x} ${y})`}
            role="button"
            tabIndex={0}
            aria-label={t(label)}
            aria-pressed={i === spot}
            className={
              "place" + (i === spot ? " now" : "") + (number(i) ? " set" : "")
            }
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              pick(i === spot ? -1 : i);
            }}
          >
            <circle r={number(i) || i === spot ? 2.8 : 1.7} />
            {!!number(i) && (
              <text textAnchor="middle" y="1.3">
                {number(i)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="tools">
        {size("length", "Длина поля, м|Pitch length, m", 130)}
        {size("width", "Ширина, м|Width, m", 100)}
        {spot >= 0 && !!number(spot) && (
          <button
            type="button"
            onClick={() => {
              change({
                ...p,
                points: p.points.filter((q) => q.spot !== spot),
              });
              pick(-1);
            }}
          >
            <Trash2 />
            {t("Убрать точку|Remove point")}
          </button>
        )}
        {!p.points.length && previous && (
          <button type="button" onClick={() => change(previous)}>
            <Copy />
            {t("Взять точки с другой метки|Use points from another mark")}
          </button>
        )}
      </div>
      {send && (
        <small>
          {t(
            "Красные метки станут соперниками, остальные — вашей командой. Связки на кадре покажут метры. Точность зависит от точек и размера поля.|Red marks become opponents, the rest your team. Links on the frame show metres. Accuracy depends on the points and the pitch size.",
          )}
        </small>
      )}
      {send && !players.length && (
        <small className="warn">
          {t(
            "На кадре пока нет игроков. Вернитесь к рисунку и отметьте их.|No players on the frame yet. Go back to the drawing and mark them.",
          )}
        </small>
      )}
      {!!lost && (
        <small className="warn">
          {t(
            "Не попали на поле и не перенесутся, фигур|Outside the pitch and will not be moved, shapes",
          )}
          : {lost}
        </small>
      )}
      <div className="tools">
        <button type="button" onClick={close}>
          <Check />
          {t(send ? "К рисунку|Back to drawing" : "Готово|Done")}
        </button>
        {send && (
          <button
            type="button"
            className="lime"
            disabled={!pieces.length || bad}
            onClick={() => send(pieces, p)}
          >
            {t("Открыть на доске|Open on the board")}
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
  return { aim, panel, fit: ready(f) && f.error <= 3 ? f : undefined };
}
