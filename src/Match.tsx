import { useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Download,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import "./match.css";
import { ask } from "./ask";
import type { Data, Team } from "./data";
import type { T } from "./Editor";
import {
  drop,
  fill,
  ink,
  onPitch,
  play,
  put,
  reshape,
  rotate,
  shapes,
  sizeOf,
  sizes,
  wrap,
  type Match,
} from "./match.ts";

const W = 680,
  H = 900;
const day = (s: string) => s.split("-").reverse().join(".");
const short = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1) + "…" : s;
type Who = { name: string; number?: number };
type Named = (id: string) => Who;

/** An upright pitch with the players. The same picture on screen and on paper. */
function Pitch({
  m,
  who,
  chosen,
  empty,
}: {
  m: Match;
  who: Named;
  chosen?: string;
  empty?: string;
}) {
  return (
    <>
      <rect width={W} height={H} rx="18" fill="#258060" />
      {[0, 2, 4, 6].map((i) => (
        <rect
          key={i}
          y={(i * H) / 8}
          width={W}
          height={H / 8}
          fill="#ffffff0d"
        />
      ))}
      <g fill="none" stroke="#ffffff90" strokeWidth="3">
        <rect x="24" y="24" width={W - 48} height={H - 48} />
        <path
          d={`M24 ${H / 2}H${W - 24}M155 24V150H525V24M155 ${H - 24}V${H - 150}H525V${H - 24}M250 24V68H430V24M250 ${H - 24}V${H - 68}H430V${H - 24}`}
        />
        <circle cx={W / 2} cy={H / 2} r="78" />
      </g>
      {m.spots.map((s, i) => {
        const p = s.player ? who(s.player) : undefined,
          fill = i ? m.shirt : m.keeper;
        return (
          <g
            key={i}
            data-place={i}
            transform={`translate(${s.x * W} ${s.y * H})`}
          >
            {s.player && s.player === chosen && (
              <circle r="42" fill="#c2f857" />
            )}
            <circle
              r="31"
              fill={p ? fill : "#ffffff30"}
              stroke="white"
              strokeWidth="4"
              strokeDasharray={p ? undefined : "9 7"}
            />
            <text
              y="10"
              textAnchor="middle"
              fontSize="28"
              fontWeight="800"
              fontFamily="Manrope Variable, Arial, sans-serif"
              fill={p ? ink(fill) : "white"}
            >
              {p ? (p.number ?? "") : (empty ?? "")}
            </text>
            {p && (
              <text
                y="58"
                textAnchor="middle"
                fontSize="24"
                fontWeight="700"
                fontFamily="Manrope Variable, Arial, sans-serif"
                fill="white"
                stroke="#0b3a2acc"
                strokeWidth="5"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {short(p.name, 13)}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

/** One A4 page: the line-up, the bench, changes and notes. */
function Sheet({
  m,
  team,
  who,
  t,
}: {
  m: Match;
  team: Team;
  who: Named;
  t: T;
}) {
  const { order, wrong, minutes } = play(m),
    changes = order.filter((s) => !wrong.has(s.id)),
    label = (id: string) => {
      const p = who(id);
      return (p.number ? p.number + " " : "") + p.name;
    };
  const font = "Manrope Variable, Arial, sans-serif",
    left = 720,
    room = 1360;
  let y = 190;
  const lines: { y: number; text: string; bold?: boolean }[] = [];
  const block = (title: string, rows: string[]) => {
    if (!rows.length || y > room - 60) return;
    lines.push({ y, text: title, bold: true });
    y += 34;
    const fits = Math.max(1, Math.floor((room - y) / 29)),
      shown = rows.length > fits ? rows.slice(0, fits - 1) : rows;
    for (const text of shown) {
      lines.push({ y, text });
      y += 29;
    }
    if (shown.length < rows.length) {
      lines.push({
        y,
        text: t("и ещё|and more") + " " + (rows.length - shown.length),
      });
      y += 29;
    }
    y += 22;
  };
  block(
    t("Запасные|Bench"),
    m.bench.map((id) => short(label(id), 24)),
  );
  block(
    t("Замены|Substitutions"),
    changes.map(
      (s) =>
        s.minute +
        "′ " +
        short(who(s.off).name, 10) +
        " → " +
        short(who(s.on).name, 10),
    ),
  );
  if (changes.length)
    block(
      t("Минуты|Minutes"),
      [...minutes]
        .sort((a, b) => b[1] - a[1])
        .map(([id, n]) => short(who(id).name, 18) + " · " + n),
    );
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1050 1485"
      fontFamily={font}
      fill="#102922"
    >
      <rect width="1050" height="1485" fill="white" />
      <text x="40" y="78" fontSize="42" fontWeight="800">
        {short(
          team.name + (m.opponent.trim() ? " — " + m.opponent.trim() : ""),
          40,
        )}
      </text>
      <text x="40" y="122" fontSize="25" fill="#61736b">
        {[
          m.date && day(m.date),
          m.time,
          m.formation,
          m.minutes + " " + t("мин|min"),
        ]
          .filter(Boolean)
          .join(" · ")}
      </text>
      <svg x="40" y="160" width="650" height="860" viewBox={`0 0 ${W} ${H}`}>
        <Pitch m={m} who={who} />
      </svg>
      {wrap(m.notes.trim(), 48, 10).map((text, i) => (
        <text key={i} x="40" y={1080 + i * 32} fontSize="24">
          {text}
        </text>
      ))}
      {lines.map((l) => (
        <text
          key={l.y}
          x={left}
          y={l.y}
          fontSize={l.bold ? 25 : 22}
          fontWeight={l.bold ? 800 : 500}
        >
          {l.text}
        </text>
      ))}
      <text x="40" y="1450" fontSize="19" fill="#61736b">
        Touchline
      </text>
    </svg>
  );
}

export function MatchView({
  m,
  team,
  data,
  t,
  commit,
  close,
}: {
  m: Match;
  team: Team;
  data: Data;
  t: T;
  commit: (change: Partial<Data>) => boolean;
  close: () => void;
}) {
  const [chosen, choose] = useState(""),
    [minute, setMinute] = useState(String(Math.round(m.minutes / 2))),
    [off, setOff] = useState(""),
    [on, setOn] = useState(""),
    [error, warn] = useState(""),
    [held, hold] = useState<{ i: number; x: number; y: number }>();
  const svg = useRef<SVGSVGElement>(null),
    start = useRef<{ i: number; x: number; y: number; far: boolean }>(
      undefined,
    );
  const matches = data.matches!,
    save = (next: Match) =>
      commit({ matches: matches.map((x) => (x.id === m.id ? next : x)) }),
    change = (patch: Partial<Match>) => save({ ...m, ...patch });
  const who: Named = (id) =>
    team.players.find((x) => x.id === id) ?? {
      name: t("убран|removed"),
    };
  const starters = m.spots.map((s) => s.player).filter(Boolean),
    out = team.players
      .map((x) => x.id)
      .filter((id) => !starters.includes(id) && !m.bench.includes(id)),
    { minutes, wrong, order } = play(m),
    size = sizeOf(m.formation),
    at = Math.round(+minute),
    field = onPitch(m, at || 1),
    waiting = [...minutes.keys()].filter((id) => !field.includes(id)),
    shown = held
      ? {
          ...m,
          spots: m.spots.map((s, i) => (i === held.i ? { ...s, ...held } : s)),
        }
      : m;

  function where(e: React.PointerEvent) {
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
    const keep = (n: number, edge: number) =>
      Math.round(Math.min(1 - edge, Math.max(edge, n)) * 1000) / 1000;
    return { x: keep(q.x / W, 0.06), y: keep(q.y / H, 0.05) };
  }
  function press(i: number) {
    const here = m.spots[i].player;
    if (chosen && chosen !== here) {
      save(put(m, chosen, i));
      choose("");
    } else choose(chosen ? "" : here);
  }
  const chip = (id: string) => {
    const p = who(id);
    return (
      <button
        key={id}
        type="button"
        className={id === chosen ? "chip selected" : "chip"}
        aria-pressed={id === chosen}
        onClick={() => choose(id === chosen ? "" : id)}
      >
        {p.number && <b>{p.number}</b>}
        {p.name}
      </button>
    );
  };
  async function picture() {
    warn("");
    const box = document.createElement("div"),
      root = createRoot(box);
    try {
      flushSync(() => root.render(<Sheet {...{ m, team, who, t }} />));
      const el = box.querySelector("svg")!;
      el.setAttribute("width", "1050");
      el.setAttribute("height", "1485");
      const image = new Image();
      image.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(el));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1050;
      canvas.height = 1485;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      const blob = await new Promise<Blob | null>((r) =>
        canvas.toBlob(r, "image/png"),
      );
      if (!blob) throw Error("png");
      const a = document.createElement("a"),
        url = URL.createObjectURL(blob);
      a.href = url;
      a.download =
        [team.name, m.opponent, m.date]
          .filter(Boolean)
          .join("-")
          .replace(/[^\p{L}\p{N}]+/gu, "-") + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      warn(
        t(
          "Не удалось сохранить картинку. Повторите.|Could not save the picture. Try again.",
        ),
      );
    } finally {
      root.unmount();
    }
  }
  return (
    <div className="match">
      <div className="flex">
        <button onClick={close}>← {t("Все группы|All teams")}</button>
        <button
          aria-label={t("Удалить матч|Delete match")}
          onClick={async () => {
            if (
              (await ask(
                t,
                "Удалить матч и состав?|Delete the match and its line-up?",
                "Удалить|Delete",
                true,
              )) &&
              commit({ matches: matches.filter((x) => x.id !== m.id) })
            )
              close();
          }}
        >
          <Trash2 />
        </button>
      </div>
      <div className="matchHead">
        <label>
          {t("Соперник|Opponent")}
          <input
            maxLength={60}
            value={m.opponent}
            onChange={(e) => change({ opponent: e.target.value })}
          />
        </label>
        <label>
          {t("Дата матча|Match date")}
          <input
            type="date"
            value={m.date}
            onChange={(e) => change({ date: e.target.value })}
          />
        </label>
        <label>
          {t("Начало|Kick-off")}
          <input
            type="time"
            value={m.time}
            onChange={(e) => change({ time: e.target.value.slice(0, 5) })}
          />
        </label>
        <label>
          {t("Длительность, мин|Length, min")}
          <input
            key={m.minutes}
            type="number"
            min={10}
            max={130}
            defaultValue={m.minutes}
            onBlur={(e) => {
              const n = Math.round(e.target.valueAsNumber);
              if (n >= 10 && n <= 130) change({ minutes: n });
              else e.target.value = String(m.minutes);
            }}
          />
        </label>
        <label>
          {t("Формат|Format")}
          <select
            value={size}
            onChange={(e) => {
              choose("");
              save(reshape(m, shapes[+e.target.value][0]));
            }}
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n} × {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Схема|Shape")}
          <select
            value={m.formation}
            onChange={(e) => {
              choose("");
              save(reshape(m, e.target.value));
            }}
          >
            {shapes[size].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          {t("Форма|Shirts")}
          <input
            type="color"
            value={m.shirt}
            onChange={(e) => change({ shirt: e.target.value })}
          />
        </label>
        <label>
          {t("Форма вратаря|Keeper shirt")}
          <input
            type="color"
            value={m.keeper}
            onChange={(e) => change({ keeper: e.target.value })}
          />
        </label>
      </div>
      <div className="matchMain">
        <svg
          ref={svg}
          className="lineup"
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label={t("Состав на поле|Line-up")}
          onPointerDown={(e) => {
            const g = (e.target as Element).closest("[data-place]");
            if (!g || !e.isPrimary || e.button) return;
            start.current = {
              i: +g.getAttribute("data-place")!,
              x: e.clientX,
              y: e.clientY,
              far: false,
            };
            svg.current!.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const s = start.current;
            if (!s) return;
            if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.far = true;
            if (s.far) hold({ i: s.i, ...where(e) });
          }}
          onPointerUp={(e) => {
            const s = start.current;
            start.current = undefined;
            hold(undefined);
            if (!s) return;
            if (!s.far) return press(s.i);
            const to = where(e);
            change({
              spots: m.spots.map((v, i) => (i === s.i ? { ...v, ...to } : v)),
            });
          }}
          onPointerCancel={() => {
            start.current = undefined;
            hold(undefined);
          }}
        >
          <Pitch m={shown} who={who} chosen={chosen} empty="+" />
          {m.spots.map((s, i) => (
            <circle
              key={i}
              data-place={i}
              className="grip"
              cx={(held?.i === i ? held.x : s.x) * W}
              cy={(held?.i === i ? held.y : s.y) * H}
              r="48"
              fill="transparent"
              role="button"
              tabIndex={0}
              aria-label={
                t("Место|Place") +
                " " +
                (i + 1) +
                " · " +
                (s.player ? who(s.player).name : t("свободно|free"))
              }
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                press(i);
              }}
            />
          ))}
        </svg>
        <div className="squad">
          <p role="status">
            {chosen
              ? who(chosen).name +
                ": " +
                t("нажмите место на поле|tap a place on the pitch")
              : t(
                  "Нажмите игрока, затем место на поле. Фишки можно двигать.|Tap a player, then a place on the pitch. Tokens can be dragged.",
                )}
          </p>
          {chosen && (
            <div className="tools">
              {!m.bench.includes(chosen) && (
                <button
                  type="button"
                  onClick={() => {
                    save(drop(m, chosen, true));
                    choose("");
                  }}
                >
                  {t("На скамейку|To the bench")}
                </button>
              )}
              {!out.includes(chosen) && (
                <button
                  type="button"
                  onClick={() => {
                    save(drop(m, chosen, false));
                    choose("");
                  }}
                >
                  {t("Не играет|Not playing")}
                </button>
              )}
              {team.players.some((x) => x.id === chosen) && (
                <label>
                  {t("Номер|Number")}
                  <input
                    key={chosen}
                    type="number"
                    min={1}
                    max={99}
                    defaultValue={who(chosen).number ?? ""}
                    onBlur={(e) => {
                      const n = e.target.valueAsNumber,
                        number =
                          Number.isInteger(n) && n >= 1 && n <= 99
                            ? n
                            : undefined;
                      if (number === who(chosen).number) return;
                      commit({
                        teams: data.teams!.map((g) =>
                          g.id === team.id
                            ? {
                                ...g,
                                players: g.players.map((x) =>
                                  x.id === chosen ? { ...x, number } : x,
                                ),
                              }
                            : g,
                        ),
                      });
                    }}
                  />
                </label>
              )}
            </div>
          )}
          <h3>
            {t("Запасные|Bench")} · {m.bench.length}
          </h3>
          <div className="tools bench">{m.bench.map(chip)}</div>
          {!!out.length && (
            <>
              <h3>
                {t("Не играют|Not playing")} · {out.length}
              </h3>
              <div className="tools">{out.map(chip)}</div>
            </>
          )}
          {starters.length < m.spots.length && !!m.bench.length && (
            <button type="button" onClick={() => save(fill(m))}>
              <Users />
              {t("Заполнить по порядку|Fill in list order")}
            </button>
          )}
          <h3>{t("Замены|Substitutions")}</h3>
          <form
            className="tools subForm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!(at >= 1 && at < m.minutes))
                return warn(
                  t(
                    "Минута должна быть внутри матча.|The minute must be within the match.",
                  ),
                );
              if (!field.includes(off) || !waiting.includes(on))
                return warn(
                  t(
                    "Выберите, кто уходит и кто выходит.|Choose who goes off and who comes on.",
                  ),
                );
              warn("");
              if (
                change({
                  subs: [
                    ...m.subs,
                    { id: crypto.randomUUID(), minute: at, off, on },
                  ],
                })
              ) {
                setOff("");
                setOn("");
              }
            }}
          >
            <input
              type="number"
              aria-label={t("Минута замены|Minute of change")}
              min={1}
              max={m.minutes - 1}
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
            />
            <select
              aria-label={t("Уходит|Off")}
              value={field.includes(off) ? off : ""}
              onChange={(e) => setOff(e.target.value)}
            >
              <option value="">{t("Уходит|Off")}</option>
              {field.map((id) => (
                <option key={id} value={id}>
                  {who(id).name}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Выходит|On")}
              value={waiting.includes(on) ? on : ""}
              onChange={(e) => setOn(e.target.value)}
            >
              <option value="">{t("Выходит|On")}</option>
              {waiting.map((id) => (
                <option key={id} value={id}>
                  {who(id).name}
                </option>
              ))}
            </select>
            <button disabled={m.subs.length >= 60}>
              <Plus />
              {t("Замена|Change")}
            </button>
          </form>
          <ol className="subs">
            {order.map((s) => (
              <li key={s.id} className={wrong.has(s.id) ? "warn" : ""}>
                <b>{s.minute}′</b>
                <span>
                  {who(s.off).name} → {who(s.on).name}
                  {wrong.has(s.id) &&
                    " · " +
                      t("не сходится с составом|does not match the line-up")}
                </span>
                <button
                  type="button"
                  aria-label={t("Убрать замену|Remove change")}
                  onClick={() =>
                    change({ subs: m.subs.filter((x) => x.id !== s.id) })
                  }
                >
                  <Trash2 />
                </button>
              </li>
            ))}
          </ol>
          {!!m.bench.length && starters.length === m.spots.length && (
            <button
              type="button"
              onClick={async () => {
                if (
                  m.subs.length &&
                  !(await ask(
                    t,
                    "Заменить текущий список замен?|Replace the current changes?",
                    "Заменить|Replace",
                  ))
                )
                  return;
                change({ subs: rotate(m) });
              }}
            >
              <RefreshCw />
              {t("Поровну времени всем|Even playing time")}
            </button>
          )}
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      {!!starters.length && (
        <details className="minutes">
          <summary>{t("Сыгранные минуты|Minutes played")}</summary>
          <ul>
            {[...minutes]
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => (
                <li key={id}>
                  <span>{who(id).name}</span>
                  <i aria-hidden="true">
                    <i style={{ width: (100 * n) / m.minutes + "%" }} />
                  </i>
                  <b>{n}</b>
                </li>
              ))}
          </ul>
        </details>
      )}
      <label>
        {t("Задание на матч|Match notes")}
        <textarea
          rows={4}
          maxLength={2000}
          value={m.notes}
          onChange={(e) => change({ notes: e.target.value })}
        />
      </label>
      <div className="tools">
        <button className="dark" onClick={() => window.print()}>
          <Printer />
          {t("Печать / PDF|Print / PDF")}
        </button>
        <button onClick={picture}>
          <Download />
          {t("Скачать картинкой|Download picture")}
        </button>
      </div>
      <small>
        {t(
          "На листе есть имена игроков. Отправляйте его только тем, кому они нужны.|The sheet shows player names. Send it only to people who need them.",
        )}
      </small>
      {createPortal(
        <div className="matchSheet">
          <Sheet {...{ m, team, who, t }} />
        </div>,
        document.body,
      )}
    </div>
  );
}
