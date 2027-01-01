import { useState } from "react";
import { createPortal } from "react-dom";
import { topics } from "../studio/catalog";
import { StockFields } from "./Adapt";
import { ask } from "./ask";
import {
  addWeek,
  loads,
  matchLabel,
  nearby,
  occupied,
  sameGroup,
  proposeDay,
  suggestLoad,
  weekDays,
  type Load,
} from "./cycle";
import {
  total,
  uid,
  type Data,
  type Drill,
  type Plan,
  type Stock,
  type Team,
} from "./data";
import { newMatch } from "./match";
import { findTeam, planTeam, unavailableTeam } from "./teams";
import "./microcycle.css";

type Props = {
  data: Data;
  date: string;
  list: Drill[];
  t: (s: string) => string;
  commit: (change: Partial<Data>) => boolean;
  open: (p: Plan) => Promise<boolean>;
};
type Config = { time: number; topic: number; goal: string; load?: Load };
export function Microcycle(props: Props) {
  const { data, date, t, commit } = props;
  const teams = data.teams ?? [];
  const [id, choose] = useState(
    planTeam(data, data.draft)?.id ?? (unavailableTeam(data, data.draft) ? "" : teams[0]?.id),
  );
  const team = teams.find((x) => x.id === id);
  const [expanded, expand] = useState(false);
  const [name, change] = useState("");
  const [age, setAge] = useState(12);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    date < "0001-01-08" ||
    date > "9999-12-24"
  )
    return null;
  const days = weekDays(date);
  return (
    <details
      className="row micro"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        {t("Микроцикл и нагрузка|Microcycle & load")} · {days[0].slice(5)} —{" "}
        {days[6].slice(5)}
      </summary>
      {expanded && (
        <>
          <label>
            {t("Группа|Team")}
            <select
              value={team?.id ?? ""}
              onChange={(e) => choose(e.target.value)}
            >
              {teams.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name} · U{g.age}
                </option>
              ))}
              <option value="">{t("Новая группа|New team")}</option>
            </select>
          </label>
          {!team ? (
            <form
              className="tools"
              onSubmit={(e) => {
                e.preventDefault();
                const g = { id: uid(), name: name.trim(), age, players: [] };
                if (commit({ teams: [...teams, g] })) {
                  choose(g.id);
                  change("");
                }
              }}
            >
              <label>
                {t("Название|Name")}
                <input
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => change(e.target.value)}
                />
              </label>
              <label>
                U
                <input
                  type="number"
                  min={5}
                  max={19}
                  required
                  value={age || ""}
                  onChange={(e) => setAge(+e.target.value)}
                />
              </label>
              <button
                disabled={
                  !name.trim() || !!findTeam(teams, name) || teams.length >= 50
                }
              >
                {t("Создать группу|Create team")}
              </button>
              {findTeam(teams, name) && (
                <small>
                  {t("Выберите существующую группу|Select the existing team")}
                </small>
              )}
            </form>
          ) : (
            <Week
              key={JSON.stringify([
                team.id,
                days[0],
                data.matches
                  ?.filter((m) => m.team === team.id)
                  .map((m) => m.date),
              ])}
              {...props}
              days={days}
              team={team}
            />
          )}
        </>
      )}
    </details>
  );
}

function Week({
  data,
  date,
  list,
  days,
  team,
  t,
  commit,
  open,
}: Props & { days: string[]; team: Team }) {
  const matches = data.matches ?? [];
  const fixtures = matches
    .filter((m) => m.team === team.id && m.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const [fixture, select] = useState("");
  const [matchDay, move] = useState(date);
  const [players, count] = useState(
    Math.min(40, Math.max(2, team.players.length || data.draft.players)),
  );
  const [stock, equip] = useState<Stock | undefined>(data.draft.stock);
  const [selected, set] = useState<Record<string, Config>>({});
  const [preview, show] = useState<Plan[]>([]);
  const [error, warn] = useState("");
  const min = t("мин|min");
  const group = team.name;
  const near = (d: string) => nearby(d, matches, team.id);
  const recommended = (d: string) => suggestLoad(d, near(d), team.age);
  const label = (d: string) => matchLabel(d, near(d));
  const sessions = (plans: Plan[], d: string) =>
    plans.filter(
      (p) =>
        p.date === d && sameGroup(data, p, {team: group, teamId: team.id}),
    );
  const blocks = (p: Plan) =>
    p.blocks
      .map((b) => (b.exercise ? t(b.exercise.name) : b.phase))
      .join(" · ");
  const reset = () => {
    show([]);
    warn("");
  };
  const dates = days.filter((d) => selected[d]);
  const modify = (d: string, patch: Partial<Config>) => {
    reset();
    set({ ...selected, [d]: { ...selected[d], ...patch } });
  };
  async function saveMatch(next: string) {
    const previous = fixtures.find((m) => m.id === fixture);
    if (!previous && !next) return;
    const question = next
      ? t("Сохранить дату матча?|Save match date?") + " " + next
      : t(
          "Убрать дату матча и сохранить состав?|Clear match date and retain the line-up?",
        );
    if (
      !(await ask(
        t,
        question +
          " " +
          t(
            "Планы и журнал останутся без изменений. Выбор тренировочных дней сбросится.|Saved plans and history will stay unchanged. Training day selection will reset.",
          ),
      ))
    )
      return;
    commit({
      matches: previous
        ? matches.map((m) => (m.id === fixture ? { ...m, date: next } : m))
        : [newMatch(team, next), ...matches],
    });
  }
  function generate() {
    reset();
    const plans: Plan[] = [];
    for (const d of dates) {
      const cfg = selected[d];
      const plan = proposeDay(
        {
          ...cfg,
          date: d,
          dates: near(d),
          load: cfg.load ?? recommended(d),
          team: group,
          teamId: team.id,
          age: team.age,
          players,
          stock,
        },
        list,
        [...data.log, ...plans],
        t,
        topics,
      );
      if (!plan)
        return warn(
          d +
            " · " +
            t(
              "Не хватает подходящих упражнений. Проверьте состав, инвентарь и длительность.|Too few suitable drills. Check players, equipment and duration.",
            ),
        );
      plans.push(plan);
    }
    show(plans);
  }
  const printable = (
    <section className="microReport">
      <h2>
        {group} · U{team.age}
      </h2>
      <p>
        {days[0]} — {days[6]}
      </p>
      {days.map((d) => (
        <article key={d}>
          <b>
            {d} · {label(d)}
          </b>
          {fixtures
            .filter((m) => m.date === d)
            .map((m) => (
              <p key={m.id}>
                {t("Матч|Match")} {m.opponent} · {m.minutes} {min}
              </p>
            ))}
          {[data.plans, data.log].map((rows, i) =>
            sessions(rows, d).map((p) => (
              <p key={p.id}>
                <strong>
                  {i ? t("Факт|Actual") : t("План|Plan")} · {total(p)} {min}
                </strong>{" "}
                · {p.title} · {p.micro ? t(loads[p.micro.load]) : "—"}
                {p.micro &&
                  label(d) !== matchLabel(d, p.micro.dates) &&
                  " · " +
                    t("при создании|as saved") +
                    " " +
                    matchLabel(d, p.micro.dates)}
                {p.goal && <small>{p.goal}</small>}
              </p>
            )),
          )}
        </article>
      ))}
      <p>
        {t(
          "MD — день матча. Указана плановая нагрузка, это ориентир тренера, не медицинская оценка.|MD is match day. Planned load is a coaching guide, not a medical assessment.",
        )}
      </p>
    </section>
  );
  const clash = preview.some((p) => occupied(data, p));
  const conflict = fixtures.some(
    (m) => m.id !== fixture && m.date === matchDay,
  );
  return (
    <>
      <form
        className="microGrid"
        onSubmit={(e) => {
          e.preventDefault();
          void saveMatch(matchDay);
        }}
      >
        <label>
          {t("Матч|Match")}
          <select
            value={fixture}
            onChange={(e) => {
              select(e.target.value);
              move(fixtures.find((m) => m.id === e.target.value)?.date ?? date);
            }}
          >
            <option value="">{t("Добавить матч|Add match")}</option>
            {fixtures.map((m) => (
              <option key={m.id} value={m.id}>
                {m.date} {m.opponent}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Дата матча|Match day")}
          <input
            type="date"
            required
            value={matchDay}
            min="0001-01-01"
            max="9999-12-31"
            onChange={(e) => move(e.target.value)}
          />
        </label>
        <button
          disabled={
            conflict ||
            (!fixture && matches.length >= 500) ||
            fixtures.some((m) => m.id === fixture && m.date === matchDay)
          }
        >
          {fixture ? t("Перенести|Move match") : t("Добавить матч|Add match")}
        </button>
        {fixture && (
          <button type="button" onClick={() => saveMatch("")}>
            {t("Отменить матч|Cancel match")}
          </button>
        )}
      </form>
      {conflict && (
        <small>
          {t("На эту дату уже есть матч|Already a match on this date")}
        </small>
      )}
      <details open>
        <summary>{t("Обзор недели|Week overview")}</summary>
        {printable}
        <button
          onClick={() => {
            document.body.classList.add("printMicro");
            try {
              window.print();
            } finally {
              document.body.classList.remove("printMicro");
            }
          }}
        >
          {t("Печать недели / PDF|Print week / PDF")}
        </button>
      </details>
      {createPortal(
        <div className="microPaper">{printable}</div>,
        document.body,
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          generate();
        }}
      >
        <h3>{t("Дни тренировок|Training days")}</h3>
        <small>
          {t(
            "Учитываем ближайшие матчи за 7 дней до и после. При двух датах указаны обе.|Nearest matches within seven days either side. Both offsets are shown where applicable.",
          )}
        </small>
        <label>
          {t("Игроков|Players")}
          <input
            required
            type="number"
            min={2}
            max={40}
            value={players || ""}
            onChange={(e) => {
              reset();
              count(+e.target.value);
            }}
          />
        </label>
        <details>
          <summary>{t("Инвентарь|Equipment")}</summary>
          <StockFields
            stock={stock}
            change={(s) => {
              reset();
              equip(s);
            }}
            t={t}
          />
        </details>
        {days.map((d) => {
          const cfg = selected[d];
          const taken = occupied(data, { date: d, team: group });
          return (
            <div key={d} className="microDay">
              <label>
                <input
                  type="checkbox"
                  checked={!!cfg}
                  disabled={near(d).includes(d)}
                  onChange={(e) => {
                    if (e.target.checked)
                      modify(d, {
                        time: team.age < 8 ? 40 : 60,
                        topic: 1,
                        goal: "",
                      });
                    else {
                      const next = { ...selected };
                      delete next[d];
                      set(next);
                      reset();
                    }
                  }}
                />{" "}
                {d.slice(5)} · {label(d)}{" "}
                {taken && t(" · только копия| · copy only")}
              </label>
              {cfg && (
                <>
                  <div className="microGrid">
                    <label>
                      {t("Минут|Minutes")}
                      <input
                        type="number"
                        required
                        min={20}
                        max={120}
                        value={cfg.time || ""}
                        onChange={(e) => modify(d, { time: +e.target.value })}
                      />
                    </label>
                    <label>
                      {t("Тема|Topic")}
                      <select
                        value={cfg.topic}
                        onChange={(e) => modify(d, { topic: +e.target.value })}
                      >
                        {topics.slice(1).map((s, i) => (
                          <option key={i} value={i + 1}>
                            {t(s)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("Нагрузка|Load")}
                      <select
                        value={cfg.load ?? recommended(d)}
                        onChange={(e) =>
                          modify(d, { load: e.target.value as Load })
                        }
                      >
                        {Object.entries(loads).map(([k, s]) => (
                          <option key={k} value={k}>
                            {t(s)}
                            {k === recommended(d) ? " ★" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label>
                    {t("Цель|Objective")}
                    <input
                      maxLength={240}
                      placeholder={t("Подобрать по теме|Suggest from topic")}
                      value={cfg.goal}
                      onChange={(e) => modify(d, { goal: e.target.value })}
                    />
                  </label>
                </>
              )}
            </div>
          );
        })}
        <button className="dark" disabled={!dates.length}>
          {t("Предложить занятия|Suggest sessions")}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {preview.map((p) => (
        <article key={p.id} className="microDay">
          <small>
            {p.date} · {label(p.date)} · {p.time} {min} ·{" "}
            {t(loads[p.micro!.load])}
          </small>
          <h3>{p.title}</h3>
          <p>{p.goal}</p>
          <p>{blocks(p)}</p>
          <button
            onClick={() =>
              open(occupied(data, p) ? { ...p, date: "", micro: undefined } : p)
            }
          >
            {occupied(data, p)
              ? t("Открыть копию без даты|Open undated copy")
              : t("Изменить в черновике|Edit in draft")}
          </button>
        </article>
      ))}
      {preview.length > 0 &&
        (clash ? (
          <p>
            {t(
              "Есть занятые дни. Снимите их для сохранения недели или откройте отдельную копию.|Some days are occupied. Deselect them to save the week or open a separate copy.",
            )}
          </p>
        ) : (
          <button
            className="lime"
            onClick={async () => {
              const plans = addWeek(data, preview);
              if (
                plans &&
                (await ask(
                  t,
                  t("Добавить в календарь?|Add to calendar?") +
                    " " +
                    dates.join(", "),
                  "Добавить|Add",
                )) &&
                commit({ plans })
              ) {
                set({});
                reset();
              }
            }}
          >
            {t("Сохранить неделю|Save week")}
          </button>
        ))}
    </>
  );
}
