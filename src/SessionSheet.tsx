import { signed, theirs } from "./credit.ts";
import { ClubSheet, ExportDeck } from "./ClubSheet";
import { Field } from "./Field";
import { total, type Plan } from "./data";
import type { T } from "./Editor";
import {
  Table2,
  PanelsTopLeft,
  Timer,
  Printer,
  ClipboardList,
  Presentation,
} from "lucide-react";
import "./sheet.css";
const formats = [
  "Таблица|Table",
  "На поле|Pitchside",
  "Карточки|Cards",
  "Клуб|Club",
  "Слайды|Slides",
];
const icons = [Table2, Timer, PanelsTopLeft, ClipboardList, Presentation];
export function SheetTools({
  q,
  done,
  view,
  change,
  t,
  light,
  toggle,
}: {
  q: Plan;
  done: boolean;
  light: boolean;
  toggle: () => void;
  view: number;
  change: (v: number) => void;
  t: T;
}) {
  return (
    <div className="sheetTools">
      <div>
        {formats.map((label, i) => {
          const Icon = icons[i];
          return (
            <button key={i} aria-pressed={i === view} onClick={() => change(i)}>
              <Icon />
              {t(label)}
            </button>
          );
        })}
      </div>
      {view === 4 && <ExportDeck q={q} done={done} t={t} />}
      <label className="lightToggle">
        <input type="checkbox" checked={light} onChange={toggle} />
        {t("Светлое поле|Light pitch")}
      </label>
      <button className="lime" onClick={() => window.print()}>
        <Printer />
        {t("Печать / PDF|Print / PDF")}
      </button>
    </div>
  );
}
export function SessionSheet({
  q,
  t,
  view,
  kit,
  warning,
  done,
  light,
}: {
  light: boolean;
  q: Plan;
  t: T;
  view: number;
  kit: React.ReactNode;
  warning: (
    d: NonNullable<Plan["blocks"][number]["exercise"]>,
    q: Plan,
  ) => string;
  done: boolean;
}) {
  if (view >= 3)
    return (
      <ClubSheet q={q} done={done} t={t} slides={view === 4} light={light} />
    );
  const compact = view === 1,
    cards = view === 2;
  let clock = 0;
  const min = t("мин|min");
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div className={"sheet v" + view + (light ? " ink" : "")}>
      <div className="sheetHead">
        <div className="brandLine">
          <b>
            TOUCHLINE　/　
            {t(
              done
                ? "Отчёт о занятии|Session report"
                : "План-конспект|Session plan",
            )}
          </b>
          <span>
            {q.date
              ? q.date.split("-").reverse().join(".")
              : t("Без даты|Undated")}
          </span>
        </div>
        <div className="sheetTitle">
          <h2>{q.title || t("Тренировка|Training session")}</h2>
          <b>
            {total(q)} {min}
          </b>
        </div>
        <div className="facts">
          {[
            q.team,
            "U" + q.age,
            q.players + " " + t("игроков|players"),
            q.blocks.length + " " + t("бл.|blocks"),
            total(q) !== q.time
              ? t("План|Target") + " " + q.time + " " + min
              : "",
          ]
            .filter(Boolean)
            .join("　/　")}
        </div>
        {q.goal && (
          <p>
            <b>{t("Цель|Goal")}　</b>
            {q.goal}
          </p>
        )}
        {kit}
      </div>
      {view === 0 && (
        <div className="matrix headerRow">
          {[
            "Время|Time",
            "Схема|Diagram",
            "Содержание и организация|Activity and setup",
            "Акценты тренера|Coaching points",
          ].map((x) => (
            <span key={x}>{t(x)}</span>
          ))}
        </div>
      )}
      {q.blocks.map(({ exercise: d, min: m, note, phase }, i) => {
        const from = clock;
        clock += m;
        const name = d ? t(d.name) : phase || t("Свой блок|Custom block");
        const times = (
          <div className="times">
            <strong>
              {pad(from)}–{pad(clock)}
            </strong>
            <span>
              {m} {min}
            </span>
          </div>
        );
        const diagram = d && (
          <div className="figure">
            <Field d={d} frame={d.frames[d.cover ?? 0]} />
            <div>
              {d.frames.length > 1 && (
                <>
                  {t("Кадр|Frame")} {(d.cover ?? 0) + 1} / {d.frames.length}{" "}
                  ·{" "}
                </>
              )}
              {Math.floor(q.players / d.size)} × {d.size} {t("игр.|players")} ·{" "}
              {d.field} {t("м|m")}
            </div>
            <b className="warn">{warning(d, q)}</b>
          </div>
        );
        const heading = (
          <div>
            {phase && d && <span className="phase">{phase}</span>}
            <h3>{name}</h3>
          </div>
        );
        const notes = note && <p className="notes">{note}</p>;
        const cue = d && (
          <>
            {d.cue && <p className="cue">{t(d.cue)}</p>}
            {!compact && (
              <>
                {d.easy && <p>− {t(d.easy)}</p>}
                {d.hard && <p>+ {t(d.hard)}</p>}
              </>
            )}
          </>
        );
        if (!d)
          return (
            <section key={i} className="matrix rest">
              {times}
              {heading}
              {notes}
            </section>
          );
        if (cards)
          return (
            <section className="exerciseCard" key={i}>
              <div className="cardTitle">
                {times}
                {heading}
              </div>
              <div className="cardBody">
                <div>
                  {diagram}
                  {d.frames.length > 1 && (
                    <div className="film">
                      {d.frames.map((f, j) =>
                        j === (d.cover ?? 0) ? null : (
                          <div key={j}>
                            <Field d={d} frame={f} />
                            {t("Кадр|Frame")} {j + 1}
                          </div>
                        ),
                      )}
                    </div>
                  )}
                  <p>
                    {[
                      t("Мячи|Balls") + " × " + d.balls,
                      t("Фишки|Cones") + " × " + d.cones,
                      d.bibs ? t("Манишки|Bibs") + " × " + d.bibs : "",
                      d.goals ? t("Ворота|Goals") + " × " + d.goals : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div>
                  <b>{t(d.goal)}</b>
                  <p>{t(d.rules)}</p>
                  {theirs(d) && signed(d.credit) && (
                    <small>
                      {t("Автор|Author")}: {signed(d.credit)}
                    </small>
                  )}
                  {notes}
                  {cue}
                </div>
              </div>
            </section>
          );
        return (
          <section key={i} className="matrix">
            {times}
            {diagram}
            <div>
              {heading}
              {compact ? <p>{t(d.goal)}</p> : <p>{t(d.rules)}</p>}
              {theirs(d) && signed(d.credit) && (
                <small>
                  {t("Автор|Author")}: {signed(d.credit)}
                </small>
              )}
              {notes}
            </div>
            <div>
              {!compact && <b>{t(d.goal)}</b>}
              {cue}
            </div>
          </section>
        );
      })}
      {q.review && (
        <section className="review">
          <b>{t("Итоги|Review")}</b>
          <p>{q.review}</p>
        </section>
      )}
      {compact && !done && (
        <div className="lines">
          <b>
            {t(
              "Что увидел в игре · что повторить|Observed in play · next steps",
            )}
          </b>
          <div />
          <div />
        </div>
      )}
      <div className="foot">
        {t(
          "Сплошная стрелка — пас / штрих — рывок / волна — ведение|Solid arrow — pass / dashes — run / wave — dribble",
        )}
      </div>
    </div>
  );
}
