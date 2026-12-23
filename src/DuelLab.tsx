import { useMemo, useState } from "react";
import { duelDrill, initial, outcomes, simulate, type Setup } from "./duel";
import type { Drill } from "./data";
import type { T } from "./Editor";
import { Replay } from "./Replay";
import { Field } from "./Field";
const cases: [string, Partial<Setup>][] = [
  ["Сейв|Save", {}],
  ["Борьба|Challenge", { pressure: 3 }],
  ["Отбор|Tackle", { pressure: 5 }],
  ["Штанга|Post", { delay: 700, aim: 1.8 }],
  ["Перекладина|Crossbar", { delay: 700, height: 1.8 }],
  ["Дальний угол|Far corner", { speed: 22, aim: 1.4, delay: 560 }],
];
const sliders: [keyof Setup, string, number, number, number][] = [
  ["pressure", "Давление|Pressure", 0, 5, 1],
  ["delay", "Реакция вратаря, мс|Keeper delay, ms", 100, 800, 20],
  ["aim", "От центра ворот, м|Offset, m", -2.5, 2.5, 0.1],
  ["height", "Высота цели, м|Target height, m", 0, 2.5, 0.1],
  ["speed", "Скорость удара, м/с|Shot speed, m/s", 9, 24, 1],
];
export function DuelLab({
  t,
  back,
  save,
  add,
  edit,
}: {
  t: T;
  back: () => void;
  save: (d: Drill) => void;
  add: (d: Drill) => void;
  edit: (d: Drill) => void;
}) {
  const [q, set] = useState(initial),
    [active, apply] = useState(initial),
    [cursor, seek] = useState<number>();
  const drill = useMemo(() => duelDrill(active, "goal-demo"), [active]);
  const sim = useMemo(() => simulate(active), [active]);
  const dirty = sliders.some(([key]) => q[key] !== active[key]);
  const change = (next: Setup) => {
    set(next);
    apply({ ...next });
    seek(undefined);
  };
  return (
    <article className="goalLab">
      <button onClick={back}>← {t("Упражнения|Exercises")}</button>
      <h2>{t(drill.name)}</h2>
      <p>
        {t(
          "Успеет ли защитник закрыть удар? Сравните варианты и измените одно условие.|Can the defender close down the shot? Compare examples and change one condition.",
        )}
      </p>
      <div className="tools">
        {cases.map(([label, patch]) => (
          <button key={label} onClick={() => change({ ...initial, ...patch })}>
            {t(label)}
          </button>
        ))}
      </div>
      <div className="goalGrid">
        <div>
          {cursor === undefined ? (
            <Replay key={JSON.stringify(active)} d={drill} t={t} />
          ) : (
            <>
              <Field d={drill} frame={sim.at(cursor / sim.seconds)} />
              <button onClick={() => seek(undefined)}>
                {t("Вернуться в 3D|Back to 3D")}
              </button>
            </>
          )}
          <b>{t("Разбор по событиям · 2D|Event review · 2D")}</b>
          <div className="tools">
            {sim.events.map(({ type, time }, i) => (
              <button
                key={i}
                aria-pressed={cursor === time}
                onClick={() => seek(time)}
              >
                {time.toFixed(2)} · {t(outcomes[type])}
              </button>
            ))}
          </div>
        </div>
        <div className="goalControls">
          {sliders.map(([key, label, min, max, step]) => (
            <label key={key}>
              {t(label)} <strong>{q[key]}</strong>
              <input
                type="range"
                aria-label={key}
                min={min}
                max={max}
                step={step}
                value={q[key]}
                onChange={(e) => set({ ...q, [key]: +e.target.value })}
              />
            </label>
          ))}
          <button className="lime" onClick={() => change(q)}>
            {t("Разыграть эпизод|Run play")}
          </button>
          {dirty && (
            <small role="status">
              {t(
                "Примените изменения для нового расчёта.|Run the play to apply changes.",
              )}
            </small>
          )}
          <p>
            {t(
              "3 игрока · 24 × 18 м · 10 мин. Вратарь в оранжевом. Учебная модель для сравнения решений.|3 players · 24 × 18 m · 10 min. Keeper in orange. A training model for comparing decisions.",
            )}
          </p>
          <div className="tools">
            <button disabled={dirty} onClick={() => save(drill)}>
              {t("В мои упражнения|Save to library")}
            </button>
            <button
              className="lime"
              disabled={dirty}
              onClick={() => add(drill)}
            >
              {t("В план|Add to plan")}
            </button>
            <button disabled={dirty} onClick={() => edit(drill)}>
              {t("Копия для доски|Board copy")}
            </button>
          </div>
          <small>
            {t(
              "Копия для доски сохраняет позиции в 11 кадрах без физики и прыжка вратаря.|Board copies keep 11 snapshots without physics or diving.",
            )}
          </small>
        </div>
      </div>
    </article>
  );
}
