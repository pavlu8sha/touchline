import { StockFields, DrillEquipment } from "./Adapt";
import { useState } from "react";
import { Clock3, RefreshCw, Shuffle } from "lucide-react";
import { type Drill, type Plan, issues } from "./data";
import { type Wish, compose, swap } from "./compose.ts";
import { topics } from "../studio/catalog";
import { Field } from "./Field";
import type { T } from "./Editor";
const limits = { age: [5, 19], players: [2, 40], time: [20, 120] } as const;
const steps = { age: 1, players: 1, time: 5 };
export function Compose({
  from,
  list,
  log,
  t,
  apply,
}: {
  from: Plan;
  list: Drill[];
  log: Plan[];
  t: T;
  apply: (p: Plan) => void;
}) {
  const clamp = (k: keyof typeof limits, n: number) =>
    Math.min(limits[k][1], Math.max(limits[k][0], n));
  const [wish, setWish] = useState<Wish>(() => ({
    age: clamp("age", from.age),
    players: clamp("players", from.players),
    time: clamp("time", from.time),
    topic: 1,
    team: from.team,
    teamId: from.teamId,
    stock: from.stock,
  }));
  const make = (w: Wish) => compose(w, list, log, t, topics);
  const [draft, setDraft] = useState(() => make(wish));
  const change = (patch: Partial<Wish>) => {
    const next = { ...wish, ...patch };
    setWish(next);
    setDraft(make(next));
  };
  const { plan, roles } = draft,
    min = t("мин|min");
  const main = plan.blocks[roles.indexOf("main")]?.exercise;
  const spare = plan.blocks.some(
    (b) => b.exercise && issues(b.exercise, plan).spare,
  );
  return (
    <div className="compose">
      <div className="wish">
        {(["age", "players", "time"] as const).map((k, i) => (
          <div key={k}>
            <small>
              {t(["Возраст|Age", "Игроков|Players", "Минут|Minutes"][i])}
            </small>
            <div>
              <button
                aria-label={t(
                  [
                    "Младше|Younger",
                    "Меньше игроков|Fewer players",
                    "Короче|Shorter",
                  ][i],
                )}
                disabled={wish[k] <= limits[k][0]}
                onClick={() => change({ [k]: clamp(k, wish[k] - steps[k]) })}
              >
                −
              </button>
              <b>
                {k === "age" ? "U" : ""}
                {wish[k]}
              </b>
              <button
                aria-label={t(
                  [
                    "Старше|Older",
                    "Больше игроков|More players",
                    "Длиннее|Longer",
                  ][i],
                )}
                disabled={wish[k] >= limits[k][1]}
                onClick={() => change({ [k]: clamp(k, wish[k] + steps[k]) })}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <details>
        <summary>{t("Доступный инвентарь|Available equipment")}</summary>
        <StockFields
          t={t}
          stock={wish.stock}
          change={(stock) => change({ stock })}
        />
      </details>
      <div className="tools themes">
        {topics.slice(1).map((name, i) => (
          <button
            key={name}
            aria-pressed={wish.topic === i + 1}
            className={wish.topic === i + 1 ? "chip selected" : "chip"}
            onClick={() => change({ topic: i + 1 })}
          >
            {t(name)}
          </button>
        ))}
      </div>
      {main && main.topic !== wish.topic && (
        <p className="warn">
          {t(
            "Для этого возраста нет упражнений на такую тему, подобрана близкая.|No drills on this theme for this age, a close one is used.",
          )}
        </p>
      )}
      <ol>
        {plan.blocks.map((b, i) => (
          <li key={i}>
            {b.exercise ? (
              <Field d={b.exercise} close="tiny" />
            ) : (
              <span className="pause">
                <Clock3 />
              </span>
            )}
            <div>
              <small>
                {b.phase} · {b.min} {min}
              </small>
              <b>{b.exercise ? t(b.exercise.name) : b.note}</b>
              {b.exercise && <DrillEquipment d={b.exercise} p={plan} t={t} />}
            </div>
            {b.exercise && (
              <button
                aria-label={t("Заменить упражнение|Swap drill")}
                onClick={() => setDraft(swap(draft, i, wish, list, log))}
              >
                <RefreshCw />
              </button>
            )}
          </li>
        ))}
      </ol>
      {spare && (
        <small>
          {t(
            "Состав не делится на группы поровну: лишние игроки входят по кругу.|The squad does not split evenly: rotate the extra players.",
          )}
        </small>
      )}
      <div className="pair actions">
        <button onClick={() => setDraft(make(wish))}>
          <Shuffle />
          {t("Другой вариант|Another")}
        </button>
        <button className="lime" onClick={() => apply(plan)}>
          {t("Взять в план|Use this plan")}
        </button>
      </div>
    </div>
  );
}
