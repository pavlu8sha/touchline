import { useState } from "react";
import {
  adapt,
  alternatives,
  issues,
  shortage,
  drillEquipment,
  equipmentStatus,
  stockItems,
  total,
  type Drill,
  type Plan,
  type Stock,
} from "./data";

type T = (s: string) => string;
export const itemNames: Record<(typeof stockItems)[number], string> = {
  balls: "Мячи|Balls",
  cones: "Фишки|Cones",
  bibs: "Манишки|Bibs",
  goals: "Ворота|Goals",
};

export function StockFields({
  stock,
  change,
  t,
}: {
  stock: Stock | undefined;
  change: (s: Stock | undefined) => void;
  t: T;
}) {
  return (
    <div className="stock">
      {stockItems.map((k) => (
        <label key={k}>
          {t(itemNames[k])}
          <input
            type="number"
            min="0"
            max="999"
            inputMode="numeric"
            placeholder="—"
            value={stock?.[k] ?? ""}
            onChange={(e) => {
              const v = e.target.value,
                n = +v;
              if (v !== "" && !(Number.isInteger(n) && n >= 0 && n <= 999))
                return;
              const next: Stock = { ...stock, [k]: v === "" ? undefined : n };
              for (const key of stockItems)
                if (next[key] === undefined) delete next[key];
              change(Object.keys(next).length ? next : undefined);
            }}
          />
        </label>
      ))}
      <small style={{ gridColumn: "1 / -1" }}>{t("Пусто — запас неизвестен; 0 — предметов нет.|Blank = stock unknown; 0 = none on hand.")}</small>
    </div>
  );
}

export function Shortage({ q, t }: { q: Plan; t: T }) {
  const lack = shortage(q);
  if (!lack.length) return null;
  return (
    <p className="warn shortage" role="note">
      {t("Не хватает|Short")}:{" "}
      {lack
        .map(
          (x) =>
            t(itemNames[x.item]) +
            " " +
            x.need +
            " / " +
            x.have +
            " " +
            t("в наличии|on hand"),
        )
        .join(" · ")}
    </p>
  );
}

/** Reuse the same inventory math in catalogue, manual adaptation and Roll. */
export function equipmentText(status: ReturnType<typeof equipmentStatus>, t: T) {
  const lack = status.lack.map(({ item, need, have }) =>
    t(itemNames[item]) + " " + need + "/" + have);
  return [
    lack.length ? t("Не хватает (нужно/есть)|Short (need/on hand)") + ": " + lack.join(", ") : "",
    status.unknown.length ? t("Запас неизвестен|Stock unknown") + ": " +
      status.unknown.map(item => t(itemNames[item])).join(", ") : "",
  ].filter(Boolean).join(" · ");
}
export function DrillEquipment({ d, p, t }: { d: Drill; p: Pick<Plan, "players" | "stock">; t: T }) {
  const status = drillEquipment(d, p), text = equipmentText(status, t);
  return text ? <small className={status.lack.length ? "warn equipmentHint" : "equipmentHint"}>{text}</small> : null;
}
export function describe(d: Drill, q: Plan, t: T) {
  const x = issues(d, q);
  return [
    x.spare
      ? t("Без роли|Unassigned") +
        " · " +
        x.spare +
        " " +
        t("из групп по |from groups of ") +
        d.size
      : "",
    x.age ? t("Возраст от |Age from ") + "U" + d.age : "",
  ]
    .filter(Boolean)
    .join(" / ");
}

export function Adapt({
  p,
  list,
  t,
  apply,
}: {
  p: Plan;
  list: Drill[];
  t: T;
  apply: (q: Plan) => void;
}) {
  const [players, setPlayers] = useState(p.players),
    [time, setTime] = useState(p.time),
    [stock, setStock] = useState(p.stock),
    [swap, setSwap] = useState<Record<number, string>>({});
  const valid =
    Number.isInteger(players) &&
    players >= 1 &&
    players <= 100 &&
    Number.isInteger(time) &&
    time >= p.blocks.length &&
    time <= 360;
  const min = t("мин|min");
  const preview = valid
    ? adapt(
        p,
        { players, time, stock },
        " · " + players + " " + t("игр.|pl.") + " / " + time + " " + min,
      )
    : p;
  const result: Plan = {
    ...preview,
    blocks: preview.blocks.map((b, i) => {
      const alt = list.find((d) => d.id === swap[i]);
      return alt ? { ...b, exercise: alt } : b;
    }),
  };
  return (
    <form
      className="adapt"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) apply(result);
      }}
    >
      <p>
        {t(
          "Создаётся копия. Исходный план с названием сохраняется в «Моих планах» без изменений.|A copy is created. A named original is kept unchanged in Plans.",
        )}
      </p>
      <div className="pair">
        <label>
          {t("Игроков|Players")}
          <input
            type="number"
            min="1"
            max="100"
            required
            value={players}
            onChange={(e) => setPlayers(+e.target.value)}
          />
        </label>
        <label>
          {t("Минут|Minutes")}
          <input
            type="number"
            min={Math.max(1, p.blocks.length)}
            max="360"
            required
            value={time}
            onChange={(e) => setTime(+e.target.value)}
          />
        </label>
      </div>
      <b>{t("Инвентарь в наличии|Kit on hand")}</b>
      <StockFields stock={stock} change={setStock} t={t} />
      <ol className="changes">
        {p.blocks.map((b, i) => {
          const d = result.blocks[i].exercise,
            old = b.exercise,
            alts = old ? alternatives(old, result, list) : [],
            note = d ? describe(d, result, t) : "";
          return (
            <li key={i}>
              <div className="flex">
                <span>
                  {d ? t(d.name) : b.phase || b.note || t("Пауза|Break")}
                </span>
                <b>
                  {b.min} → {result.blocks[i].min} {min}
                </b>
              </div>
              {note && <small className="warn">{note}</small>}
              {d && <DrillEquipment d={d} p={result} t={t} />}
              {old && (note || swap[i] || (d && drillEquipment(d, result).lack.length > 0)) && (
                <select
                  aria-label={t("Замена|Replacement")}
                  value={swap[i] ?? ""}
                  onChange={(e) => setSwap({ ...swap, [i]: e.target.value })}
                >
                  <option value="">
                    {alts.length
                      ? t("Оставить и раздать роли|Keep and assign roles")
                      : t(
                          "Замены той же темы нет, раздайте роли|No same-topic fit, assign roles",
                        )}
                  </option>
                  {alts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {t(a.name)} · {a.size} · U{a.age}+{equipmentText(drillEquipment(a, result), t) && " · " + equipmentText(drillEquipment(a, result), t)}
                    </option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex">
        <b>
          {total(result)} / {result.time} {min}
        </b>
        {!valid && (
          <small className="warn">
            {t("Не меньше минуты на блок|At least one minute per block")}
          </small>
        )}
      </div>
      <Shortage q={result} t={t} />
      <button className="lime" disabled={!valid}>
        {t("Создать копию|Create copy")}
      </button>
    </form>
  );
}
