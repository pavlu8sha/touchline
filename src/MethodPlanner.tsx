import { fieldwork } from "./fieldwork";
import { useState } from "react";
import {
  buildSession,
  stages,
  themes,
  indexSchema,
  type RecordIndex,
  type Request,
} from "./method";
import { today, type Drill, type Team, type Plan, inventory } from "./data";
import { Field } from "./Field";
import type { T } from "./Editor";

export function MethodPlanner({
  inspect,
  t,
  draft,
  log,
  open,
  records,
  load,
  teams,
}: {
  inspect: (d: Drill) => void;
  teams: Team[];
  records: RecordIndex;
  load: (rows: RecordIndex) => void;
  t: T;
  draft: Plan;
  log: Plan[];
  open: (p: Plan) => Promise<boolean>;
}) {
  const [q, set] = useState<Request>({
    team: draft.team,
    date: draft.date || today(),
    players: draft.players,
    age: draft.age,
    time: draft.time,
    focus: draft.method?.focus ?? 0,
    stage: -1,
  });
  const [preview, show] = useState<ReturnType<typeof buildSession>>(),
    [error, warn] = useState(false);
  const [bad, fail] = useState(false),
    [term, search] = useState(""),
    [limit, more] = useState(6);
  const [unique, collapse] = useState(true);
  const [language, lang] = useState("");
  const change = (v: Partial<Request>) => {
    set({ ...q, ...v });
    show(undefined);
    warn(false);
  };
  const p = preview?.plan;
  const [linked, onlyLinked] = useState(false);
  const examplesFor = (r: RecordIndex[number]) =>
    fieldwork.filter((d) => r.examples?.includes(d.id));
  const found = records.filter(
    (r) =>
      (!linked || examplesFor(r).length > 0) &&
      [
        r.file,
        r.kind,
        r.key,
        "U" + r.age,
        ...examplesFor(r).map((d) => t(d.name)),
        ...r.tags.map((i) => t(themes[i][0])),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const seen = new Set<string>();
  const matches = found.filter(
    (r) => !unique || !r.key || (!seen.has(r.key) && seen.add(r.key)),
  );
  const stock = p && inventory(p);
  return (
    <details className="row planner">
      <summary>
        {t("Собрать занятие по цели|Build a goal-based session")}
      </summary>
      <p>
        {t(
          "Выберите наблюдаемое действие. Сначала посмотрите план, затем откройте независимый черновик.|Choose a behaviour to observe. Review the proposal before opening a separate draft.",
        )}
      </p>
      <details>
        <summary>
          {t("Личный указатель конспектов|Private session index")} ·{" "}
          {records.length}
        </summary>
        <p>
          {t(
            "Загрузите Club-index.json. Имена файлов остаются в памяти этой вкладки. Темы определены приблизительно. Выбор записи подставит параметры для нового плана. Исходный текст и схемы не копируются.|Load Club-index.json. File names stay in tab memory. Topics are estimates. Pick a reference to fill planning inputs. No source text or diagrams are copied.",
          )}
        </p>
        <input
          type="file"
          aria-label="Club index"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 2000000) throw Error();
              const parsed = indexSchema.parse(JSON.parse(await f.text()));
              load(parsed.records);
              fail(false);
              onlyLinked(false);
              search("");
              more(6);
            } catch {
              fail(true);
            }
          }}
        />
        {bad && (
          <p role="alert">
            {t(
              "Неверный указатель. Выберите файл ещё раз.|Invalid index. Choose a file again.",
            )}
          </p>
        )}
        {!!records.length && (
          <>
            <input
              placeholder={t("Файл или тема|File or topic")}
              value={term}
              onChange={(e) => {
                search(e.target.value);
                more(6);
              }}
            />
            {records.some((r) => examplesFor(r).length > 0) && (
              <label className="dedupe">
                <input
                  type="checkbox"
                  checked={linked}
                  onChange={(e) => {
                    onlyLinked(e.target.checked);
                    more(6);
                  }}
                />
                {t("Только с анимацией|Animated examples only")}
              </label>
            )}
            <label className="dedupe">
              <input
                type="checkbox"
                checked={unique}
                onChange={(e) => collapse(e.target.checked)}
              />
              {t("Скрыть повторяющийся текст|Hide matching texts")}
            </label>
            <small>
              {matches.length} / {records.length}
            </small>
            {matches.slice(0, limit).map((r, i) => (
              <div key={i} className="sourceRow">
                <b>
                  {r.file} · №{r.part}
                </b>
                <small>
                  {[
                    r.kind,
                    r.age ? "U" + r.age : "",
                    r.minutes ? r.minutes + " " + t("мин|min") : "",
                    r.key ? "#" + r.key : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                <div className="tools">
                  {examplesFor(r).map((d) => (
                    <button
                      key={d.id}
                      className="lime"
                      onClick={() => inspect(d)}
                    >
                      ▶ {t(d.name)}
                    </button>
                  ))}
                  {r.tags.map((k) => (
                    <button
                      key={k}
                      onClick={() =>
                        change({
                          focus: k,
                          ...(r.age >= 6 && r.age <= 17 ? { age: r.age } : {}),
                          ...(r.minutes >= 30 && r.minutes <= 100
                            ? { time: r.minutes }
                            : {}),
                        })
                      }
                    >
                      {t(themes[k][0])}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {matches.length > limit && (
              <button onClick={() => more(limit + 12)}>
                {t("Ещё записи|More records")}
              </button>
            )}
            <button
              onClick={() => {
                load([]);
                onlyLinked(false);
                search("");
                more(6);
              }}
            >
              {t("Закрыть указатель|Close index")}
            </button>
          </>
        )}
      </details>
      {teams.length > 0 && (
        <label>
          {t("Состав из групп|Use team roster")}
          <select
            value=""
            aria-label="Method roster"
            onChange={(e) => {
              const g = teams.find((x) => x.id === e.target.value);
              if (g)
                change({ team: g.name, age: g.age, players: g.players.length });
            }}
          >
            <option value="">{t("Выбрать группу|Choose team")}</option>
            {teams.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} · U{g.age} · {g.players.length}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pair">
        <label>
          {t("Группа|Team")}
          <input
            aria-label="Method team"
            value={q.team}
            onChange={(e) => change({ team: e.target.value })}
          />
        </label>
        <label>
          {t("Дата|Date")}
          <input
            type="date"
            aria-label="Method date"
            value={q.date}
            onChange={(e) => change({ date: e.target.value })}
          />
        </label>
        {(["age", "players", "time"] as const).map((k, i) => (
          <label key={k}>
            {t(
              [
                "Возраст U6–U17|Age U6–U17",
                "Игроки 4–24|Players 4–24",
                "Минуты 30–100|Minutes 30–100",
              ][i],
            )}
            <input
              aria-label={"Method " + k}
              type="number"
              value={q[k] || ""}
              onChange={(e) => change({ [k]: +e.target.value })}
            />
          </label>
        ))}
        <label>
          {t("Тема|Topic")}
          <select
            value={q.focus}
            onChange={(e) => change({ focus: +e.target.value })}
          >
            {themes.map((v, i) => (
              <option key={i} value={i}>
                {t(v[0])}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        {t("Этап цикла|Cycle phase")}
        <select
          value={q.stage}
          onChange={(e) => change({ stage: +e.target.value })}
        >
          <option value="-1">
            {t("По результату в журнале|From journal feedback")}
          </option>
          {stages.map((v, i) => (
            <option key={i} value={i}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
      <p>{t(themes[q.focus][1])}</p>
      <button
        className="dark"
        onClick={() => {
          try {
            show(buildSession(q, log, t));
            lang(t("ru|en"));
            warn(false);
          } catch {
            warn(true);
            show(undefined);
          }
        }}
      >
        {t("Предложить план|Suggest session")}
      </button>
      {error && (
        <p role="alert">
          {t(
            "Введите группу и дату, проверьте возраст, состав и время.|Enter team and date. Check age, players and duration.",
          )}
        </p>
      )}
      {preview && p && stock && language === t("ru|en") && (
        <section className="proposal">
          <h2>
            {p.title} · {p.time} {t("мин|min")}
          </h2>
          <p>
            {q.stage >= 0
              ? t("Этап задан тренером.|Coach selected the phase.")
              : preview.prior
                ? preview.prior.date +
                  " · " +
                  t(
                    preview.prior.method?.outcome === "ready"
                      ? "Есть подтверждение в игре. Этап повышен до следующего или оставлен на игровом.|Confirmed in play. Advanced one phase or kept at transfer."
                      : "Перенос не подтверждён. Повторяем этап.|Transfer unconfirmed. Repeat the phase.",
                  )
                : t(
                    "Нет предыдущей игровой проверки по этой теме и возрасту. Начинаем со знакомства.|No earlier transfer check for this topic and age. Start with exploration.",
                  )}
          </p>
          {preview.last && (
            <p>
              {t("Последнее занятие группы|Last team session")} ·{" "}
              {preview.last.date} · {preview.last.title} ·{" "}
              {t("Повторов за две встречи|Repeats from last two sessions")}{" "}
              {preview.repeated}
            </p>
          )}
          <b>
            {t("Наблюдение|Observe")} · {t(themes[q.focus][2])}
          </b>
          {p.blocks.map((b, i) => (
            <div className="sourceRow" key={i}>
              <strong>
                {i + 1}. {b.phase} · {b.min} {t("мин|min")}
              </strong>
              {b.exercise && (
                <div className="drillPreview">
                  <Field d={b.exercise} close="tiny" />
                  <div>
                    <b>{t(b.exercise.name)}</b>
                    <p>{t(b.exercise.rules)}</p>
                  </div>
                </div>
              )}
              <p>{b.note}</p>
            </div>
          ))}
          <p>
            {t("Мячи / фишки / манишки / ворота|Balls / cones / bibs / goals")}{" "}
            · {[stock.balls, stock.cones, stock.bibs, stock.goals].join(" / ")}
          </p>
          <small>
            {t(
              "Проверьте размеры площадок, паузы и нагрузку. Минуты блока включают объяснение и смены.|Check grid size, rest and load. Block times include coaching and rotations.",
            )}
          </small>
          <button className="lime" onClick={() => open(p)}>
            {t("Открыть как черновик|Open as draft")}
          </button>
        </section>
      )}
    </details>
  );
}
