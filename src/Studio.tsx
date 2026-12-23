import { useState } from "react";
import type { Drill, Piece } from "./data";
import type { T } from "./Editor";
import { dimensions, playback, trajectory, possession } from "./spatial";
import { Field } from "./Field";

export function Studio({
  d,
  index,
  picked,
  t,
  go,
  select,
  apply,
}: {
  d: Drill;
  index: number;
  picked: string;
  t: T;
  go: (i: number) => void;
  select: (id: string) => void;
  apply: (i: number, p: Piece) => void;
}) {
  const [time, seek] = useState(0),
    [open, toggle] = useState(false);
  const i = Math.max(1, index),
    before = d.frames[i - 1],
    after = d.frames[i],
    tempo = d.tempo ?? 1.4;
  const tracks = after.filter(
    (p) =>
      ["blue", "red", "ball"].includes(p.type) &&
      before.some((q) => q.id === p.id && q.type === p.type),
  );
  const p = tracks.find((q) => q.id === picked) ?? tracks[0];
  const origin = before.find((q) => q.id === p?.id);
  const name = (q: Piece) =>
    t(
      q.type === "blue"
        ? "Синий|Blue"
        : q.type === "red"
          ? "Красный|Red"
          : q.type === "goal"
            ? "Ворота|Goal"
            : "Мяч|Ball",
    ) +
    " " +
    (after.filter((a) => a.type === q.type).indexOf(q) + 1);
  const link =
    origin?.type === "ball" ? possession(d, i - 1, origin) : undefined;
  const runner = after.find(
    (q) => q.id === link?.first?.id && q.type === link?.first?.type,
  );
  const m: NonNullable<Piece["motion"]> = p?.motion ?? {
    start: 0,
    end: 100,
    curve: 0,
    action: p?.type === "ball" ? (link?.linked ? "carry" : "pass") : "run",
  };
  const edit = (patch: Partial<typeof m>) =>
    apply(i, { ...p, motion: { ...m, ...patch } });
  const targets = after.filter((q) =>
    m.action === "shot"
      ? q.type === "goal"
      : q.type === "red" || q.type === "blue",
  );
  const preview = (i - 1 + time / 100) / (d.frames.length - 1);
  return (
    <details
      className="director"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>
        {t("Студия анимации|Animation studio")} ·{" "}
        {((d.frames.length - 1) * tempo).toFixed(1)} {t("с|s")}
      </summary>
      {open && (
        <>
          <div className="cuts">
            {d.frames.slice(1).map((_, j) => (
              <button
                type="button"
                key={j}
                aria-pressed={j + 1 === i}
                onClick={() => {
                  go(j + 1);
                  seek(0);
                }}
              >
                {j + 1} → {j + 2}
                <small>
                  {(j * tempo).toFixed(1)} {t("с|s")}
                </small>
              </button>
            ))}
          </div>
          {p && origin ? (
            <>
              <div className="trace">
                <Field d={d} frame={playback(d).at(preview)} />
                <svg viewBox="0 0 300 150" aria-hidden="true">
                  <polyline
                    points={Array.from({ length: 101 }, (_, j) => {
                      const v =
                        link?.at(j / 100) ?? trajectory(origin, p, j / 100);
                      return v.x + "," + v.y;
                    }).join(" ")}
                    fill="none"
                    stroke="#4cc3ff"
                    strokeWidth="1.5"
                    strokeDasharray="4 2"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="7"
                    fill="none"
                    stroke="#4cc3ff"
                  />
                </svg>
              </div>
              <label>
                {t("Просмотр|Preview")} ·{" "}
                {((i - 1 + time / 100) * tempo).toFixed(2)} {t("с|s")}
                <input
                  type="range"
                  aria-label="Scrub"
                  value={time}
                  onChange={(e) => seek(+e.target.value)}
                />
              </label>
              <div className="lanes">
                {tracks.map((q) => (
                  <button
                    type="button"
                    key={q.id}
                    aria-pressed={p === q}
                    onClick={() => select(q.id)}
                  >
                    {name(q)}
                    <span>
                      <i
                        style={{
                          left: (q.motion?.start ?? 0) + "%",
                          width:
                            (q.motion?.end ?? 100) -
                            (q.motion?.start ?? 0) +
                            "%",
                          background:
                            q.type === "blue"
                              ? "#629bff"
                              : q.type === "red"
                                ? "#f57763"
                                : "#ffffff",
                        }}
                      />
                      <em style={{ left: time + "%" }} />
                    </span>
                  </button>
                ))}
              </div>
              {p.type === "ball" ? (
                <div className="tools">
                  {link?.linked && link.last && (
                    <b>
                      {t("С мячом|In possession")} · {name(link.last)}
                    </b>
                  )}
                  {m.action === "loft" && (
                    <b>
                      {t("Высота|Height")} ·{" "}
                      {(
                        (9.81 / 8) *
                        ((tempo * (m.end - m.start)) / 100) ** 2
                      ).toFixed(2)}{" "}
                      {t("м|m")}
                    </b>
                  )}
                  <select
                    aria-label="Ball action"
                    value={m.action}
                    onChange={(e) =>
                      edit({ action: e.target.value as typeof m.action })
                    }
                  >
                    <option value="pass">{t("Передача|Pass")}</option>
                    <option value="loft">
                      {t("Верховая передача|Lofted pass")}
                    </option>
                    <option value="shot">{t("Удар|Shot")}</option>
                    <option value="carry">{t("Ведение|Dribble")}</option>
                  </select>
                  {runner && link?.first && (
                    <button
                      type="button"
                      onClick={() => {
                        const first = link.first!;
                        const dx = runner.x - first.x,
                          dy = runner.y - first.y;
                        const mag = Math.hypot(dx, dy);
                        const [w, h] = dimensions(d.field);
                        const metres = Math.hypot(
                          (dx * w) / 280,
                          (dy * h) / 132,
                        );
                        const k = metres > 0.01 ? 0.48 / metres : 0;
                        apply(i, {
                          ...p,
                          x: Math.min(
                            300,
                            Math.max(
                              0,
                              runner.x + (mag ? dx * k : origin.x - first.x),
                            ),
                          ),
                          y: Math.min(
                            150,
                            Math.max(
                              0,
                              runner.y + (mag ? dy * k : origin.y - first.y),
                            ),
                          ),
                          motion: {
                            action: "carry",
                            start: 0,
                            end: 100,
                            curve: 0,
                          },
                        });
                        seek(50);
                      }}
                    >
                      {t("Вести с игроком|Carry with player")} · {name(runner)}
                    </button>
                  )}
                  <select
                    aria-label="Aim"
                    value=""
                    onChange={(e) => {
                      const target = targets[+e.target.value];
                      if (!target) return;
                      const dx = origin.x - target.x,
                        dy = origin.y - target.y;
                      const k =
                        target.type === "goal"
                          ? 0
                          : Math.min(
                              0.5,
                              0.48 /
                                (Math.hypot(
                                  (dx * dimensions(d.field)[0]) / 280,
                                  (dy * dimensions(d.field)[1]) / 132,
                                ) || 1),
                            );
                      apply(i, {
                        ...p,
                        motion: { ...m, end: 100 },
                        x: target.x + dx * k,
                        y: target.y + dy * k,
                      });
                      seek(100);
                    }}
                  >
                    <option disabled value="">
                      {t("Навести на…|Aim at…")}
                    </option>
                    {targets.map((q, j) => (
                      <option key={q.id} value={j}>
                        {name(q)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <small>
                {t(
                  "Конечная точка задаётся на поле в кадре|Edit the endpoint on the pitch in frame",
                )}{" "}
                {i + 1}.{" "}
                {t(
                  "Прицел фиксирует точку один раз.|Aiming sets the endpoint once.",
                )}
              </small>
              {link?.linked ? (
                <small>
                  {t(
                    "Мяч повторяет время и изгиб дорожки игрока.|The ball follows the player’s timing and curve.",
                  )}
                </small>
              ) : (
                (["start", "end", "curve"] as const).map((key, j) => (
                  <label key={key}>
                    {t(["Старт|Start", "Финиш|Finish", "Изгиб|Curve"][j])} ·{" "}
                    {j === 2
                      ? m[key]
                      : ((tempo * m[key]) / 100).toFixed(2) + " " + t("с|s")}
                    <input
                      type="range"
                      aria-label={key}
                      min={[0, m.start + 1, -45][j]}
                      max={[m.end - 1, 100, 45][j]}
                      value={m[key]}
                      onChange={(e) => edit({ [key]: +e.target.value })}
                    />
                  </label>
                ))
              )}
              <button
                type="button"
                onClick={() => apply(i, { ...p, motion: undefined })}
              >
                {t("Сбросить время и изгиб|Reset timing and curve")}
              </button>
            </>
          ) : (
            <p>
              {t(
                "Скопируйте кадр и переместите игрока или мяч.|Duplicate a frame and move a player or ball.",
              )}
            </p>
          )}
        </>
      )}
    </details>
  );
}
