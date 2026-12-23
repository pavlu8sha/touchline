import { signed, theirs } from "./credit.ts";
import { useState } from "react";
import { Field } from "./Field";
import { total, type Plan } from "./data";
import type { T } from "./Editor";
import "./club.css";

export function ExportDeck({ q, t, done }: { q: Plan; t: T; done: boolean }) {
  const [busy, set] = useState(false),
    [error, warn] = useState(false);
  return (
    <>
      <button
        disabled={busy}
        onClick={async () => {
          set(true);
          warn(false);
          try {
            const { writeDeck } = await import("./deck");
            await writeDeck(q, t, done);
          } catch {
            warn(true);
          } finally {
            set(false);
          }
        }}
      >
        {busy ? "…" : "PowerPoint"}
      </button>
      {error && (
        <span role="alert">
          {t("Ошибка экспорта. Повторите.|Export failed. Retry.")}
        </span>
      )}
    </>
  );
}
export function ClubSheet({
  q,
  t,
  slides,
  light,
  done,
}: {
  q: Plan;
  t: T;
  slides: boolean;
  light: boolean;
  done: boolean;
}) {
  const club = q.club || "Touchline",
    group = q.team || "U" + q.age,
    date = q.date.split("-").reverse().join("."),
    min = t("мин|min");
  const team = [q.coach, q.assistant].filter(Boolean).join(" / ");
  const title = q.title || t("Тренировка|Session");
  const mark = (
    <strong className="badge">
      {club
        .trim()
        .split(/\s+/)
        .map((s) => s[0])
        .join("")
        .slice(0, 3)
        .toUpperCase()}
    </strong>
  );
  const status = t(done ? "Проведено|Completed" : "План|Plan");
  return (
    <div
      style={
        !slides && q.design
          ? ({ "--navy": q.design.accent } as React.CSSProperties)
          : undefined
      }
      className={
        "sheet club " + (slides ? "deck" : "portrait") + (light ? " ink" : "")
      }
    >
      {slides ? (
        <section className="slide coverPage">
          {mark}
          <div>
            <b>
              {group} · {date || status}
            </b>
            <h2>{title}</h2>
            <p>{q.goal}</p>
            <p>{team}</p>
          </div>
          <footer>
            {club}　/　{total(q)} {min}
          </footer>
        </section>
      ) : (
        <header className="passport">
          <div>
            {mark}
            <b>{club}</b>
          </div>
          <div>
            <span>{t("Гл. тренер|Head coach")}</span>
            {q.coach || "—"}
            <hr />
            <span>{t("Тренер|Coach")}</span>
            {q.assistant || "—"}
          </div>
          <div>
            <span>{t("Тема|Topic")}</span>
            <b>{title}</b>
            <p>{q.goal}</p>
          </div>
          <div>
            <span>{t("Группа|Group")}</span>
            {group} · {q.players} {t("игр.|players")}
            <hr />
            {date || status} · {total(q)} {min}
          </div>
        </header>
      )}
      {q.blocks.map(({ exercise: d, min: m, note, phase }, i) => {
        const name = d ? t(d.name) : phase || t("Пауза|Break");
        const extra = d ? q.players % d.size : 0;
        const meta = [
          d &&
            Math.floor(q.players / d.size) +
              " × " +
              d.size +
              " " +
              t("игр.|players"),
          d && d.field + " " + t("м|m"),
          m + " " + min,
        ]
          .filter(Boolean)
          .join("　/　");
        return (
          <section key={i} className={slides ? "slide" : "clubRow"}>
            {slides && (
              <>
                {mark}
                <div className="slideTop">
                  <h2>{title}</h2>
                  <b>
                    {i + 1}. {name}
                  </b>
                  <p>{meta}</p>
                </div>
              </>
            )}
            <div className={"clubBody" + (!d ? " plain" : "")}>
              {d && (
                <div className="drawing">
                  <Field d={d} frame={d.frames[d.cover ?? 0]} />
                  {!slides && <small>{meta}</small>}
                </div>
              )}
              <div className="clubText">
                {!slides && (
                  <h3>
                    {i + 1}. {name}
                  </h3>
                )}
                {d && (
                  <>
                    <p>{t(d.rules)}</p>
                    {theirs(d) && signed(d.credit) && (
                      <small>
                        {t("Автор|Author")}: {signed(d.credit)}
                      </small>
                    )}
                    {slides && (
                      <>
                        <p>
                          <b>{t("Акцент|Focus")}　</b>
                          {t(d.goal)}
                        </p>
                        {d.easy && <p>− {t(d.easy)}</p>}
                        {d.hard && <p>+ {t(d.hard)}</p>}
                      </>
                    )}
                  </>
                )}
                {!slides && q.design?.focus && d && (
                  <p>
                    <b>{t("Акцент|Focus")} · </b>
                    {t(d.goal)}
                  </p>
                )}
                {!slides && q.design?.cue && d && <p>{t(d.cue)}</p>}
                {(slides || q.design?.notes !== false) && note && <p>{note}</p>}
                {!!extra && (
                  <b className="warn">
                    {t("Вне основной расстановки|Outside initial setup")} ·{" "}
                    {extra}
                  </b>
                )}
                {d && d.age > q.age && <b className="warn"> U{d.age}+</b>}
                {!slides && (
                  <b className="duration">
                    {t("Продолжительность|Duration")} — {m} {min}
                  </b>
                )}
              </div>
            </div>
            {slides && (
              <footer>
                {club}　/　{group}　·　{i + 1} / {q.blocks.length}
              </footer>
            )}
          </section>
        );
      })}
      {q.review && (
        <section className={slides ? "slide" : "clubRow"}>
          <h3>{t("Итоги|Review")}</h3>
          <p>{q.review}</p>
        </section>
      )}
    </div>
  );
}
