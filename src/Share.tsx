import { useEffect, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { type Drill, type Plan, total } from "./data";
import { plain, signed, theirs } from "./credit.ts";
import {
  drillMark,
  encode,
  encodeDrill,
  mark,
  roomy,
  sign,
  signDrill,
} from "./share.ts";
import { Field, Motion } from "./Field";
import { Replay } from "./Replay";
import { Show } from "./Show";
import type { T } from "./Editor";
/** Who made it, on what it is based and whether it may be changed. */
export function Origin({ d, t }: { d: Drill; t: T }) {
  const by = signed(d.credit),
    from = d.credit?.from;
  if (!by && !from) return null;
  return (
    <p className="origin">
      {by && (
        <span>
          {t("Автор|Author")}: {by}
        </span>
      )}
      {from && (
        <span>
          {t("На основе|Based on")}: {from}
        </span>
      )}
      {theirs(d) && !d.credit!.remix && (
        <span>
          {t("Автор просит не менять|The author asks not to change it")}
        </span>
      )}
    </p>
  );
}
function Name({
  author,
  change,
  t,
}: {
  author: string;
  change: (s: string) => void;
  t: T;
}) {
  return (
    <label>
      {t("Автор|Author")}
      <input
        value={author}
        maxLength={60}
        autoComplete="name"
        placeholder={t("Имя или клуб|Name or club")}
        onChange={(e) => change(e.target.value)}
      />
      <small>
        {t(
          "Это увидит каждый, кто откроет ссылку. Запомним для следующих.|Everyone who opens the link sees this. We keep it for the next ones.",
        )}
      </small>
    </label>
  );
}
function LinkTools({
  source,
  build,
  stamp = "",
  used,
  title,
  label,
  en,
  t,
}: {
  source: Plan | Drill;
  /** Rebuilds the link when it changes. */
  stamp?: string;
  /** The link has left the app. */
  used?: () => void;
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
    setLink("");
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
  }, [source, en, stamp]);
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
            onClick={() => {
              /* Closing the share sheet is not an error. */
              navigator.share({ title, url: link }).catch(() => {});
              used?.();
            }}
          >
            <Share2 />
            {t("Отправить|Send")}
          </button>
        )}
        <button
          disabled={!link}
          onClick={() => {
            used?.();
            void navigator.clipboard.writeText(link).then(
              () => say(t("Ссылка скопирована|Link copied")),
              () =>
                say(
                  t(
                    "Скопируйте ссылку из поля ниже|Copy the link from the field below",
                  ),
                ),
            );
          }}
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
        onFocus={(e) => {
          e.target.select();
          if (link) used?.();
        }}
      />
    </>
  );
}
export function ShareLink({
  p,
  catalogue,
  author,
  publish,
  en,
  t,
}: {
  p: Plan;
  catalogue: Drill[];
  /** The signature used last time. */
  author: string;
  publish: (author: string, credit: Plan["credit"]) => void;
  en: boolean;
  t: T;
}) {
  const [by, rename] = useState(author);
  const ready = sign(p, by.trim(), catalogue);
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
      <Name author={by} change={rename} t={t} />
      {by.trim() ? (
        <>
          <p>
            {t("Версия|Version")} {ready.credit!.version}
          </p>
          <LinkTools
            source={p}
            stamp={by}
            used={() => publish(by.trim(), ready.credit)}
            build={async () => mark + (await encode(ready, catalogue))}
            title={title}
            label={t("Ссылка на план|Plan link")}
            {...{ en, t }}
          />
        </>
      ) : (
        <p role="status">
          {t(
            "Впишите автора, и появится ссылка.|Enter the author to get the link.",
          )}
        </p>
      )}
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
      {signed(p.credit) && (
        <p className="origin">
          <span>
            {t("Автор|Author")}: {signed(p.credit)}
          </span>
          {p.credit!.from && (
            <span>
              {t("На основе|Based on")}: {p.credit!.from}
            </span>
          )}
        </p>
      )}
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
                  {signed(d.credit) !== signed(p.credit) && (
                    <Origin d={d} t={t} />
                  )}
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
  author,
  publish,
  en,
  t,
}: {
  d: Drill;
  catalogue: Drill[];
  author: string;
  publish: (d: Drill) => void;
  en: boolean;
  t: T;
}) {
  const mine = !theirs(d) && !catalogue.some((c) => c.id === d.id);
  const [by, rename] = useState(d.credit?.author || author),
    [remix, allow] = useState((d.credit ?? plain).remix);
  const signedOff = signDrill(d, by.trim(), catalogue);
  const ready = mine
    ? { ...signedOff, credit: { ...signedOff.credit!, remix } }
    : d;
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
      {mine ? (
        <>
          <Name author={by} change={rename} t={t} />
          <label className="check">
            <input
              type="checkbox"
              checked={remix}
              onChange={(e) => allow(e.target.checked)}
            />
            {t(
              "Можно менять и отправлять дальше|Others may change it and pass it on",
            )}
          </label>
          {!remix && (
            <small>
              {t(
                "Touchline уберёт у получателя кнопки изменения и отправки. От снимка экрана это не защищает.|Touchline hides the change and send buttons for the recipient. It does not stop a screenshot.",
              )}
            </small>
          )}
        </>
      ) : (
        <Origin d={d} t={t} />
      )}
      {!mine || by.trim() ? (
        <>
          {mine && (
            <p>
              {t("Версия|Version")} {ready.credit!.version}
            </p>
          )}
          <LinkTools
            source={d}
            stamp={by + remix}
            used={() => mine && publish(ready)}
            build={async () =>
              drillMark + (await encodeDrill(ready, catalogue))
            }
            title={t(d.name)}
            label={t("Ссылка на схему|Drawing link")}
            {...{ en, t }}
          />
        </>
      ) : (
        <p role="status">
          {t(
            "Впишите автора, и появится ссылка.|Enter the author to get the link.",
          )}
        </p>
      )}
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
        <Origin d={d} t={t} />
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
