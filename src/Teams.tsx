import { useState } from "react";
import { Check, Plus, Shirt, Trash2, Users, X } from "lucide-react";
import {
  type Attendance,
  type Data,
  type Drill,
  type Plan,
  type Team,
  issues,
  today,
  uid,
} from "./data";
import { MatchView } from "./Match";
import { newMatch } from "./match.ts";
import {
  better,
  findTeam,
  newPlayers,
  present,
  renameTeam,
  rollFor,
  turnout,
} from "./teams.ts";
import { ask } from "./ask";
import { DrillEquipment, Shortage } from "./Adapt";
import type { T } from "./Editor";

export function RollCall({
  team,
  value,
  change,
  t,
}: {
  team: Team;
  value: Attendance;
  change: (a: Attendance) => void;
  t: T;
}) {
  const here = new Set(value.here);
  return (
    <>
      <div className="rollList">
        {team.players.map((x) => (
          <button
            type="button"
            key={x.id}
            aria-pressed={here.has(x.id)}
            onClick={() =>
              change({
                ...value,
                here: here.has(x.id)
                  ? value.here.filter((id) => id !== x.id)
                  : [...value.here, x.id],
              })
            }
          >
            <span>{here.has(x.id) && <Check />}</span>
            {x.name}
          </button>
        ))}
      </div>
      <div className="guests">
        <span>{t("Гости не из списка|Guests not on the list")}</span>
        <button
          type="button"
          aria-label={t("Меньше гостей|Fewer guests")}
          disabled={!value.guests}
          onClick={() => change({ ...value, guests: value.guests - 1 })}
        >
          −
        </button>
        <b>{value.guests}</b>
        <button
          type="button"
          aria-label={t("Больше гостей|More guests")}
          disabled={value.guests >= 40}
          onClick={() => change({ ...value, guests: value.guests + 1 })}
        >
          +
        </button>
      </div>
    </>
  );
}

/** Marks who came and offers drills that split the new number evenly. */
export function Roll({
  team,
  p,
  list,
  t,
  apply,
}: {
  team: Team;
  p: Plan;
  list: Drill[];
  t: T;
  apply: (q: Plan) => void;
}) {
  const [value, change] = useState(() => rollFor(team, p)),
    [swaps, swap] = useState<Record<number, string>>({});
  const count = present(value),
    next: Plan = { ...p, players: Math.min(100, Math.max(1, count)) };
  const uneven = p.blocks.flatMap((b, i) => {
    const best = b.exercise && count ? better(b.exercise, next, list) : [];
    return best.length ? [{ i, d: b.exercise!, best }] : [];
  });
  const result = (): Plan => ({
    ...next,
    attendance: value,
    blocks: p.blocks.map((b, i) => {
      const alt = uneven
        .find((u) => u.i === i)
        ?.best.find((d) => d.id === swaps[i]);
      return alt ? { ...b, exercise: structuredClone(alt) } : b;
    }),
  });
  return (
    <div className="rollCall">
      <p>
        {t(
          "Все отмечены. Снимите тех, кто не пришёл.|Everyone is marked. Tap those who are missing.",
        )}
      </p>
      <RollCall {...{ team, value, change, t }} />
      {uneven.length > 0 && (
        <section className="uneven">
          <h3>
            {t("На поле |On the pitch: ")}
            {count}
            {t(". Можно подобрать удобнее|. Better fits for these drills")}
          </h3>
          {uneven.map(({ i, d, best }) => (
            <div key={i}>
              <small>
                {t(d.name)} · {t("группы по|groups of")} {d.size}
                {d.size <= count &&
                  " · " + t("ждут|waiting") + " " + issues(d, next).spare}
              </small>
              <DrillEquipment d={d} p={next} t={t} />
              <div className="tools">
                <button
                  type="button"
                  aria-pressed={!best.some((a) => a.id === swaps[i])}
                  onClick={() => swap({ ...swaps, [i]: "" })}
                >
                  {t("Оставить|Keep")}
                </button>
                {best.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    aria-pressed={a.id === swaps[i]}
                    onClick={() => swap({ ...swaps, [i]: a.id })}
                  >
                    <span>{t(a.name)} · {a.size}<DrillEquipment d={a} p={next} t={t} /></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
      {!!count && <Shortage q={result()} t={t} />}
      {!!count && result().blocks.filter(b => b.exercise && b.exercise.size > count).map((b,i) => <DrillEquipment key={i} d={b.exercise!} p={next} t={t} />)}
      <div className="actions">
        <button
          className="lime"
          disabled={!count}
          onClick={() => apply(result())}
        >
          <Check />
          {t("Готово|Done")} · {count}
        </button>
      </div>
    </div>
  );
}

export function Teams({
  data,
  t,
  commit,
  undoable,
}: {
  data: Data;
  t: T;
  commit: (change: Partial<Data>) => boolean;
  undoable: (change: Partial<Data>, text: string) => void;
}) {
  const teams = data.teams ?? [];
  const [name, setName] = useState(""),
    [age, setAge] = useState(10),
    [text, setText] = useState(""),
    [error, warn] = useState("");
  const names = newPlayers(text);
  const [matchId, open] = useState("");
  const m = data.matches?.find((x) => x.id === matchId),
    side = m && teams.find((g) => g.id === m.team);
  if (m && side)
    return (
      <MatchView
        key={m.id}
        {...{ m, data, t, commit }}
        team={side}
        close={() => {
          open("");
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <>
      {teams.map((g) => (
        <TeamCard
          key={g.id}
          {...{ g, data, t, commit, undoable }}
          open={(id) => {
            open(id);
            window.scrollTo(0, 0);
          }}
        />
      ))}
      <form
        className="row teamForm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (findTeam(teams, name))
            return warn(
              t(
                "Группа с таким названием уже есть.|A team with this name already exists.",
              ),
            );
          if (names.length > 60)
            return warn(t("Не больше 60 игроков.|60 players at most."));
          if (
            commit({
              teams: [
                ...teams,
                { id: uid(), name: name.trim(), age, players: names },
              ],
            })
          ) {
            setName("");
            setText("");
            warn("");
          }
        }}
      >
        <h2>{t("Новая группа|New team")}</h2>
        <div className="pair">
          <label>
            {t("Название группы|Team name")}
            <input
              required
              maxLength={60}
              placeholder="U10"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            {t("Возраст группы|Team age")}
            <select value={age} onChange={(e) => setAge(+e.target.value)}>
              {Array.from({ length: 15 }, (_, i) => (
                <option key={i} value={i + 5}>
                  U{i + 5}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t("Игроки, каждый с новой строки|Players, one per line")}
          <textarea
            rows={5}
            placeholder={t("Саша\nЛука\n№ 7|Sasha\nLuka\nNo. 7")}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <small>
          {t(
            "Хватит имени или номера, фамилии не нужны. Список хранится в этом браузере, попадает в вашу резервную копию и не входит в ссылки на планы.|A first name or number is enough. The list stays in this browser, is part of your backup and never goes into plan links.",
          )}
        </small>
        {error && <p role="alert">{error}</p>}
        <button className="lime" disabled={!name.trim()}>
          <Plus />
          {t("Создать группу|Create team")}
          {names.length ? " · " + names.length : ""}
        </button>
      </form>
    </>
  );
}

function TeamCard({
  g,
  data,
  t,
  commit,
  undoable,
  open,
}: {
  g: Team;
  data: Data;
  t: T;
  commit: (change: Partial<Data>) => boolean;
  undoable: (change: Partial<Data>, text: string) => void;
  open: (match: string) => void;
}) {
  const matches = (data.matches ?? [])
    .filter((x) => x.team === g.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const [text, setText] = useState(""),
    [name, setName] = useState(g.name),
    [error, warn] = useState("");
  const teams = data.teams!,
    stats = turnout(g, data.log);
  const put = (patch: Partial<Team>) =>
    teams.map((x) => (x.id === g.id ? { ...x, ...patch } : x));
  return (
    <article className="row team">
      <h2>{g.name}</h2>
      <p>
        U{g.age} · {g.players.length} {t("игр.|players")}
        {stats.sessions > 0 &&
          " · " +
            t("в среднем приходит|average turnout") +
            " " +
            stats.average.toLocaleString() +
            " · " +
            t("последнее занятие|last session") +
            " " +
            stats.last.split("-").reverse().slice(0, 2).join(".")}
      </p>
      {!g.players.length && (
        <p>
          {t(
            "Добавьте игроков, чтобы отмечать посещаемость.|Add players to track attendance.",
          )}
        </p>
      )}
      <ul>
        {stats.players.map((x) => (
          <li key={x.id}>
            <span>{x.name}</span>
            {x.of > 0 && (
              <>
                <i aria-hidden="true">
                  <i style={{ width: (100 * x.came) / x.of + "%" }} />
                </i>
                <small>
                  {x.came} {t("из|of")} {x.of}
                </small>
              </>
            )}
            <button
              aria-label={t("Убрать из группы|Remove from team") + " " + x.name}
              onClick={() =>
                undoable(
                  {
                    teams: put({
                      players: g.players.filter((y) => y.id !== x.id),
                    }),
                  },
                  x.name + " · " + t("убран из списка|removed"),
                )
              }
            >
              <X />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="addPlayer"
        onSubmit={(e) => {
          e.preventDefault();
          const fresh = newPlayers(text);
          if (!fresh.length) return;
          if (g.players.length + fresh.length > 60)
            return warn(t("Не больше 60 игроков.|60 players at most."));
          if (commit({ teams: put({ players: [...g.players, ...fresh] }) })) {
            setText("");
            warn("");
          }
        }}
      >
        <input
          aria-label={t("Новый игрок|New player")}
          placeholder={t("Имя или номер|Name or number")}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button disabled={!text.trim()}>
          <Plus />
          {t("Добавить игрока|Add player")}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="tools matchList">
        {matches.map((x) => (
          <button key={x.id} onClick={() => open(x.id)}>
            <Shirt />
            {x.opponent.trim() || t("Матч|Match")}
            {x.date &&
              " · " + x.date.split("-").reverse().slice(0, 2).join(".")}
          </button>
        ))}
        {!!g.players.length && (
          <button
            className="dark"
            onClick={() => {
              const fresh = newMatch(g, today(), matches[0]);
              if (commit({ matches: [fresh, ...(data.matches ?? [])] }))
                open(fresh.id);
            }}
          >
            <Plus />
            {t("Состав на матч|Match line-up")}
          </button>
        )}
      </div>
      <details>
        <summary>{t("Настройки группы|Team settings")}</summary>
        <form
          className="addPlayer"
          onSubmit={(e) => {
            e.preventDefault();
            const clash = findTeam(teams, name);
            if (!name.trim() || (clash && clash.id !== g.id))
              return warn(
                t(
                  "Группа с таким названием уже есть.|A team with this name already exists.",
                ),
              );
            if (commit(renameTeam(data, g.id, name.trim()))) warn("");
          }}
        >
          <input
            aria-label={t("Переименовать группу|Rename team")}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={!name.trim() || name.trim() === g.name}>
            {t("Переименовать|Rename")}
          </button>
        </form>
        <label>
          {t("Возраст группы|Team age")}
          <select
            value={g.age}
            onChange={(e) => commit({ teams: put({ age: +e.target.value }) })}
          >
            {Array.from({ length: 15 }, (_, i) => (
              <option key={i} value={i + 5}>
                U{i + 5}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={async () => {
            if (
              await ask(
                t,
                "Удалить группу, список игроков и составы на матчи? Проведённые занятия останутся в журнале.|Delete the team, its players and match line-ups? Completed sessions stay in the journal.",
                "Удалить|Delete",
                true,
              )
            )
              commit({
                retiredTeamNames: [...new Set([...(data.retiredTeamNames ?? []), g.name.trim().toLowerCase()])],
                teams: teams.filter((x) => x.id !== g.id),
                matches: data.matches?.filter((x) => x.team !== g.id),
              });
          }}
        >
          <Trash2 />
          {t("Удалить группу|Delete team")}
        </button>
      </details>
    </article>
  );
}

/** The team line in the plan: pick a saved team, then mark who came. */
export function TeamPicker({
  teams, team, unavailable,
  p,
  t,
  choose,
  roll,
  manage,
}: {
  teams: Team[];
  team?: Team;
  unavailable: boolean;
  p: Plan;
  t: T;
  choose: (g: Team) => void;
  roll: () => void;
  manage: () => void;
}) {

  const a = team && p.attendance?.team === team.id ? p.attendance : undefined;
  return (
    <div className="teamPicker">
      {unavailable && <small role="status">{t("Группа недоступна. Для смены выберите группу вручную.|Team unavailable. Select a team to reassign.")}</small>}
      {teams.length > 0 && !(team && teams.length === 1) && (
        <div className="tools">
          {teams.map((g) => (
            <button
              key={g.id}
              className={g === team ? "chip selected" : "chip"}
              aria-pressed={g === team}
              onClick={() => choose(g)}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
      {team && team.players.length > 0 && (
        <button className={a ? "rollButton done" : "rollButton"} onClick={roll}>
          <Users />
          {a
            ? t("Пришли|Here") +
              " " +
              a.here.length +
              " " +
              t("из|of") +
              " " +
              a.of +
              (a.guests ? " + " + a.guests : "")
            : t("Отметить пришедших|Mark who came")}
        </button>
      )}
      {team && !team.players.length && (
        <button className="rollButton" onClick={manage}>
          <Users />
          {t("Добавить игроков в группу|Add players to the team")}
        </button>
      )}
    </div>
  );
}
