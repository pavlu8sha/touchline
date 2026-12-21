import { ask } from "./ask";
import { useState } from "react";
import { uid, total, type Data, type Plan } from "./data";
import { purchase, saleCopy, split } from "./market";
import type { T } from "./Editor";
import { Field } from "./Field";
export function Market({
  data,
  t,
  open,
  commit,
}: {
  data: Data;
  t: T;
  open: (p: Plan) => Promise<boolean>;
  commit: (p: Partial<Data>) => boolean;
}) {
  const [author, by] = useState(""),
    [title, name] = useState(""),
    [summary, describe] = useState(""),
    [price, cost] = useState(500),
    [chosen, choose] = useState<string[]>([]),
    [rights, agree] = useState(false),
    [mode, view] = useState(0);
  const items = data.market ?? [],
    plans = chosen.flatMap((id) => data.plans.filter((p) => p.id === id)),
    ok = Number.isInteger(price) && price >= 1 && price <= 100000;
  const money = (n: number) => (n / 100).toFixed(2) + " ₽";
  const receipts = items.filter((a) => a.purchased);
  const totals = receipts.reduce(
    (sum, a) => {
      const s = split(a.price);
      return { fee: sum.fee + s.fee, net: sum.net + s.net };
    },
    { fee: 0, net: 0 },
  );
  const visible = items.filter(
    (a) => mode === 0 || (mode === 1 ? a.published : a.purchased),
  );
  return (
    <>
      <section className="academy">
        <b>Touchline · DEMO</b>
        <h2>{t("Магазин тренера|Coach market")}</h2>
        <span>
          {t(
            "Проба в своей библиотеке. Другие тренеры не видят лоты. Без списаний и выплат. Комиссия 15% для примера.|Private library simulation. Other coaches cannot see listings. No payments or payouts. Example fee 15%.",
          )}
        </span>
      </section>
      <div className="tools">
        {["Автор|Creator", "Покупатель|Buyer", "Покупки|Purchases"].map(
          (a, i) => (
            <button
              key={a}
              className={mode === i ? "active" : ""}
              onClick={() => view(i)}
            >
              {t(a)}
            </button>
          ),
        )}
      </div>
      {mode === 0 && (
        <>
          <article className="row">
            <b>
              {t("Пробных продаж|Demo sales")} · {receipts.length}
            </b>
            <p>
              {t("Автору|Creator receives")} {money(totals.net)} · Touchline{" "}
              {money(totals.fee)}
            </p>
          </article>
          <article className="row">
            <h2>{t("Конспект или серия|Plan or series")}</h2>
            {!data.plans.length ? (
              <p>
                {t(
                  "Сохраните занятие в «Мои планы», чтобы собрать лот.|Save a session to Plans to create a listing.",
                )}
              </p>
            ) : (
              <>
                <label>
                  {t("Псевдоним автора|Creator name")}
                  <input
                    maxLength={80}
                    value={author}
                    onChange={(e) => by(e.target.value)}
                  />
                </label>
                <label>
                  {t("Название лота|Listing title")}
                  <input
                    maxLength={120}
                    value={title}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <label>
                  {t("Методика и аудитория|Method and audience")}
                  <textarea
                    maxLength={600}
                    value={summary}
                    onChange={(e) => describe(e.target.value)}
                  />
                </label>
                <p>
                  {t(
                    "Выберите до 12 занятий в порядке проведения.|Select up to 12 sessions in teaching order.",
                  )}
                </p>
                {data.plans.map((q) => (
                  <label className="marketPick" key={q.id}>
                    <input
                      type="checkbox"
                      disabled={!chosen.includes(q.id) && chosen.length >= 12}
                      checked={chosen.includes(q.id)}
                      onChange={() => {
                        agree(false);
                        choose(
                          chosen.includes(q.id)
                            ? chosen.filter((v) => v !== q.id)
                            : [...chosen, q.id],
                        );
                      }}
                    />
                    {chosen.includes(q.id)
                      ? chosen.indexOf(q.id) + 1 + ". "
                      : ""}
                    {q.title} · {total(q)} {t("мин|min")}
                  </label>
                ))}
                <label>
                  {t("Цена в рублях|Price in RUB")}
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    value={price || ""}
                    onChange={(e) => cost(+e.target.value)}
                  />
                </label>
                {ok && (
                  <b>
                    {t("Автору|Creator receives")} {money(split(price).net)} ·
                    Touchline {money(split(price).fee)}
                  </b>
                )}
                <details>
                  <summary>{t("Проверить содержимое|Review contents")}</summary>
                  {plans.map((q) => (
                    <section key={q.id}>
                      <h3>{q.title}</h3>
                      <p>{q.goal}</p>
                      {q.blocks.map((b, j) => (
                        <p key={j}>
                          {[
                            b.phase,
                            b.exercise?.name,
                            b.exercise?.rules,
                            b.exercise?.goal,
                            b.exercise?.cue,
                            b.exercise?.easy,
                            b.exercise?.hard,
                            b.exercise?.field,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ))}
                    </section>
                  ))}
                </details>
                <label className="marketPick">
                  <input
                    type="checkbox"
                    checked={rights}
                    onChange={(e) => agree(e.target.checked)}
                  />
                  {t(
                    "У меня есть права на материалы. Текст проверен и не содержит личных данных.|I have the rights and checked the text for personal data.",
                  )}
                </label>
                <button
                  className="dark"
                  disabled={
                    !ok ||
                    !rights ||
                    !plans.length ||
                    !title.trim() ||
                    !summary.trim() ||
                    !author.trim()
                  }
                  onClick={() => {
                    if (
                      commit({
                        market: [
                          {
                            id: uid(),
                            author,
                            title,
                            summary,
                            price,
                            plans: plans.map(saleCopy),
                            published: true,
                            purchased: false,
                          },
                          ...items,
                        ],
                      })
                    ) {
                      choose([]);
                      name("");
                      describe("");
                      agree(false);
                      view(1);
                    }
                  }}
                >
                  {t("На демовитрину|List in demo")}
                </button>
              </>
            )}
          </article>
        </>
      )}
      {!visible.length && mode !== 0 && (
        <p>{t("Здесь пока нет материалов.|No items yet.")}</p>
      )}
      {visible.map((a) => {
        const d = a.plans[0].blocks.find((b) => b.exercise)?.exercise;
        return (
          <article className="row" key={a.id}>
            <b>
              {a.author} · v1 · {a.price} ₽
            </b>
            <h2>{a.title}</h2>
            {d && <Field d={d} frame={d.frames[d.cover ?? 0]} />}
            <p>{a.summary}</p>
            <small>
              {a.plans.length} · {a.plans.reduce((n, q) => n + total(q), 0)}{" "}
              {t("мин · Личная лицензия|min · Personal licence")}
            </small>
            {mode === 0 ? (
              <button
                onClick={() =>
                  commit({
                    market: items.map((v) =>
                      v.id === a.id ? { ...v, published: !v.published } : v,
                    ),
                  })
                }
              >
                {t(
                  a.published
                    ? "Снять с витрины|Unlist"
                    : "Вернуть на витрину|Relist",
                )}
              </button>
            ) : a.purchased ? (
              a.plans.map((q, i) => (
                <button key={q.id} onClick={() => open(saleCopy(q))}>
                  {i + 1}. {q.title} · {t("В план|Use")}
                </button>
              ))
            ) : (
              <button
                className="dark"
                onClick={async () => {
                  if (
                    (await ask(
                      t,
                      "Пробная покупка без оплаты?|Simulate purchase without payment?",
                    )) &&
                    commit({ market: purchase(items, a.id) })
                  )
                    view(2);
                }}
              >
                {t("Пример покупки|Simulate purchase")}
              </button>
            )}
          </article>
        );
      })}
    </>
  );
}
