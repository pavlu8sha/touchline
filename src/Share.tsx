import { useEffect, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { type Drill, type Plan, total } from "./data";
import { drillMark, encode, encodeDrill, mark, roomy } from "./share.ts";
import { Field, Motion } from "./Field";
import { Replay } from "./Replay";
import { Show } from "./Show";
import type { T } from "./Editor";
function LinkTools({
  source,
  build,
  title,
  label,
  en,
  t,
}: {
  source: Plan | Drill;
  /** The part of the address after the page itself, "#" included. */
  build: () => Promise<string>;
  title: string;
  label: string;
  en: boolean;
  t: T;
}) {
  const [link, setLink] = useState(""),
    [error, fail] = useState(false),
    [done, say] = useState("");
  /* Built before the tap: phones open their share sheet only right after one. */
  useEffect(() => {
    let live = true;
    build().then(
      (code) =>
        live &&
        setLink(
          location.origin +
            location.pathname +
            "?studio=1" +
            (en ? "&lang=en" : "") +
            code,
        ),
      () => live && fail(true),
    );
    return () => {
      live = false;
    };
  }, [source, en]);
  return (
    <>
      {error && (
        <p role="alert" className="warn">
          {t(
            "Этот браузер не умеет собирать ссылку. Обновите его или отправьте конспект в PDF.|This browser cannot build the link. Update it or send the outline as PDF.",
          )}
        </p>
      )}
      {link.length > roomy && (
        <p className="warn">
          {t(
            "Ссылка получилась длинной из-за ваших схем. Некоторые мессенджеры могут её обрезать.|Your own drawings make this link long. Some messengers may cut it.",
          )}
        </p>
      )}
      <div className="tools">
        {"share" in navigator && (
          <button
            className="lime"
            disabled={!link}
            onClick={() =>
              /* Closing the share sheet is not an error. */
              navigator.share({ title, url: link }).catch(() => {})
            }
          >
            <Share2 />
            {t("Отправить|Send")}
          </button>
        )}
        <button
          disabled={!link}
          onClick={() =>
            navigator.clipboard.writeText(link).then(
              () => say(t("Ссылка скопирована|Link copied")),
              () =>
                say(
                  t(
                    "Скопируйте ссылку из поля ниже|Copy the link from the field below",
                  ),
                ),
            )
          }
        >
          <Copy />
          {t("Скопировать ссылку|Copy link")}
        </button>
      </div>
      <p role="status">{done}</p>
      <input
        readOnly
        aria-label={label}
        value={link}
        onFocus={(e) => e.target.select()}
      />
    </>
  );
}
export function ShareLink({
  p,
  catalogue,
  en,
  t,
}: {
  p: Plan;
  catalogue: Drill[];
  en: boolean;
  t: T;
}) {
  const title = p.title || t("Тренировка|Training session");
  return (
    <div className="shareBox">
      <h3>{title}</h3>
      <p>
        {t(
          "Получатель откроет план со схемами без регистрации и сможет забрать себе копию. Ваши дальнейшие правки в неё не попадут.|The recipient opens the plan with diagrams without signing up and can keep a copy. Your later edits will not reach it.",
        )}
      </p>
      <p className="warn">
        {t(
          "В ссылке есть ваши заметки, и открыть её может любой, кому она попадёт. Не указывайте в них имена детей.|The link carries your notes and anyone who gets it can open it. Keep children's names out of them.",
        )}
      </p>
      <LinkTools
        source={p}
        build={async () => mark + (await encode(p, catalogue))}
        title={title}
        label={t("Ссылка на план|Plan link")}
        {...{ en, t }}
      />
    </div>
  );
}
export function Shared({ p, t, take }: { p: Plan; t: T; take: () => void }) {
  const [moving, play] = useState(-1),
    [spatial, deepen] = useState(false);
  let from = 0;
  const min = t("мин|min");
  return (
    <div className="shared">
      <p>
        {[
          p.team,
          "U" + p.age,
          p.players + " " + t("игр.|players"),
          total(p) + " " + min,
          p.date && p.date.split("-").reverse().join("."),
          p.kickoff,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {p.goal && <h3>{p.goal}</h3>}
      {p.blocks.some((b) => b.exercise) && (
        <div className="switch">
          <button
            className={spatial ? "" : "active"}
            onClick={() => deepen(false)}
          >
            {t("Весь план|Full plan")}
          </button>
          <button
            className={spatial ? "active" : ""}
            onClick={() => deepen(true)}
          >
            {t("Показ в 3D|3D show")}
          </button>
        </div>
      )}
      {spatial && <Show plan={p} t={t} />}
      {!spatial &&
        p.blocks.map((b, i) => {
          const d = b.exercise,
            at = from;
          from += b.min;
          return (
            <article key={i}>
              <small>
                {at}–{from} {min}
                {d && b.phase ? " · " + b.phase : ""}
              </small>
              <b>{d ? t(d.name) : b.phase || b.note || t("Пауза|Break")}</b>
              {d &&
                (moving === i ? (
                  <Motion d={d} />
                ) : (
                  <Field d={d} frame={d.frames[d.cover ?? 0] ?? d.frames[0]} />
                ))}
              {d && d.frames.length > 1 && (
                <button onClick={() => play(moving === i ? -1 : i)}>
                  {moving === i ? t("Стоп|Stop") : t("Анимация|Play")}
                </button>
              )}
              {d && (
                <>
                  <p>{t(d.rules)}</p>
                  {d.cue && <p className="ask">{t(d.cue)}</p>}
                </>
              )}
              {b.note && (d || b.phase) && <p className="note">{b.note}</p>}
            </article>
          );
        })}
      <div className="actions">
        <button className="lime" onClick={take}>
          <Download />
          {t("Забрать себе|Keep a copy")}
        </button>
      </div>
    </div>
  );
}

export function ShareDrill({
  d,
  catalogue,
  en,
  t,
}: {
  d: Drill;
  catalogue: Drill[];
  en: boolean;
  t: T;
}) {
  return (
    <div className="shareBox">
      <h3>{t(d.name)}</h3>
      <p>
        {t(
          "Получатель увидит схему с анимацией и правилами без регистрации и сможет забрать себе копию.|The recipient sees the drawing with its animation and rules without signing up and can keep a copy.",
        )}
      </p>
      <p className="warn">
        {t(
          "Открыть ссылку может любой, кому она попадёт. Не указывайте в схеме имена детей.|Anyone who gets the link can open it. Keep children's names out of the drawing.",
        )}
      </p>
      <LinkTools
        source={d}
        build={async () => drillMark + (await encodeDrill(d, catalogue))}
        title={t(d.name)}
        label={t("Ссылка на схему|Drawing link")}
        {...{ en, t }}
      />
    </div>
  );
}
export function SharedDrill({
  d,
  t,
  take,
}: {
  d: Drill;
  t: T;
  take: () => void;
}) {
  const [moving, play] = useState(d.frames.length > 1),
    [spatial, deepen] = useState(false);
  return (
    <div className="shared">
      <p>
        {[
          "U" + d.age + "+",
          d.size + " " + t("игр.|players"),
          d.min + " " + t("мин|min"),
          d.field + " " + t("м|m"),
        ].join(" · ")}
      </p>
      <div className="switch">
        {[false, true].map((deep) => (
          <button
            key={String(deep)}
            className={spatial === deep ? "active" : ""}
            onClick={() => deepen(deep)}
          >
            {deep ? "3D" : "2D"}
          </button>
        ))}
      </div>
      <article>
        {spatial ? (
          <Replay d={d} t={t} />
        ) : moving ? (
          <Motion d={d} />
        ) : (
          <Field d={d} frame={d.frames[d.cover ?? 0] ?? d.frames[0]} />
        )}
        {!spatial && d.frames.length > 1 && (
          <button onClick={() => play(!moving)}>
            {moving ? t("Стоп|Stop") : t("Анимация|Play")}
          </button>
        )}
        <b>{t(d.goal)}</b>
        <p>{t(d.rules)}</p>
        {d.cue && <p className="ask">{t(d.cue)}</p>}
        {d.easy && (
          <p>
            {t("Проще|Easier")}: {t(d.easy)}
          </p>
        )}
        {d.hard && (
          <p>
            {t("Сложнее|Harder")}: {t(d.hard)}
          </p>
        )}
      </article>
      <div className="actions">
        <button className="lime" onClick={take}>
          <Download />
          {t("Забрать себе|Keep a copy")}
        </button>
      </div>
    </div>
  );
}
