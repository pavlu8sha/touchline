import { ask } from "./ask";
import { useState } from "react";
import { type Data, type Plan } from "./data";
import { outline, slot, snapshot, offset } from "./cycle";
import type { T } from "./Editor";
export function Workshop({
  p,
  t,
  data,
  commit,
  draft,
  open,
  layout,
  setLayout,
}: {
  p: Plan;
  t: T;
  data: Data;
  commit: (v: Partial<Data>) => boolean;
  draft: (v: Partial<Plan>) => void;
  open: (v: Plan, sure?: boolean) => Promise<boolean>;
  layout: number;
  setLayout: (n: number) => void;
}) {
  const [name, label] = useState(""),
    [error, warn] = useState(""),
    [busy, load] = useState(false);
  const templates = data.templates ?? [];
  const design = p.design ?? {
    accent: "#202f50",
    focus: false,
    notes: true,
    cue: false,
  };
  return (
    <>
      <details className="workshop">
        <summary>
          {t("Мои шаблоны|My templates")} · {templates.length}
        </summary>
        {templates.map((a, i) => (
          <div className="tools" key={a.plan.id}>
            <button
              onClick={async () => {
                if (await open(snapshot(a.plan))) setLayout(a.view);
              }}
            >
              {a.name} · {a.plan.blocks.length}
            </button>
            <button
              onClick={async () => {
                if (
                  await ask(
                    t,
                    "Удалить шаблон?|Delete template?",
                    "Удалить|Delete",
                    true,
                  )
                )
                  commit({ templates: templates.filter((_, j) => j !== i) });
              }}
            >
              ×
            </button>
          </div>
        ))}
        <p>
          {t(
            "Соберите блоки в плане. Для клубного листа выберите цвет и разделы.|Arrange blocks in the plan. Pick a colour and sections for the club sheet.",
          )}
        </p>
        <label>
          {t("Вид|View")}
          <select value={layout} onChange={(e) => setLayout(+e.target.value)}>
            {[
              "Таблица|Table",
              "На поле|Pitchside",
              "Карточки|Cards",
              "Клуб|Club",
              "Слайды|Slides",
            ].map((v, i) => (
              <option key={v} value={i}>
                {t(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Цвет A4|A4 colour")}
          <input
            type="color"
            value={design.accent}
            onChange={(e) =>
              draft({ design: { ...design, accent: e.target.value } })
            }
          />
        </label>
        {(["focus", "notes", "cue"] as const).map((k, i) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={design[k]}
              onChange={() => draft({ design: { ...design, [k]: !design[k] } })}
            />
            {t(
              [
                "Акцент|Focus",
                "Заметки|Notes",
                "Вопрос игроку|Player question",
              ][i],
            )}
          </label>
        ))}
        <input
          placeholder={t("Имя шаблона|Template name")}
          value={name}
          onChange={(e) => label(e.target.value)}
        />
        <button
          disabled={
            !p.blocks.length ||
            !name.trim() ||
            templates.some((v) => v.name === name.trim())
          }
          onClick={() => {
            if (
              commit({
                templates: [
                  ...templates,
                  { name: name.trim(), view: layout, plan: snapshot(p) },
                ],
              })
            )
              label("");
          }}
        >
          {t("Создать шаблон|Create template")}
        </button>
      </details>
      <details className="workshop">
        <summary>Coach App {p.kickoff}</summary>
        <p>
          {t(
            "Выберите файл занятия из кабинета тренера. Состав, дата и группа обновятся в копии плана.|Choose a session file from your dashboard. Update squad size, date and group in a copy.",
          )}
        </p>
        <input
          aria-label="Coach JSON"
          type="file"
          accept=".json"
          disabled={busy}
          onChange={async (e) => {
            const input = e.currentTarget;
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            load(true);
            warn("");
            try {
              if (f.size > 8192) throw Error();
              const s = slot.parse(JSON.parse(await f.text()));
              if (!input.isConnected) return;
              if (
                await ask(
                  t,
                  [s.team, s.date, s.time, s.players + " " + t("игр.|players")]
                    .join(" · ")
                    .replaceAll("|", "/") + "?",
                )
              )
                await open(
                  {
                    ...snapshot(p),
                    team: s.team,
                    date: s.date,
                    players: s.players,
                    kickoff: s.time,
                  },
                  true,
                );
            } catch {
              warn(
                t(
                  "Проверьте файл занятия и повторите.|Check session file and retry.",
                ),
              );
            } finally {
              load(false);
            }
          }}
        />
        <p>
          {t(
            "Обратно попадут параметры занятия, заголовок, названия, правила и минуты блоков. Проверьте текст перед передачей.|Check the session details, title, names, rules and minutes before sharing.",
          )}
        </p>
        <button
          disabled={!p.kickoff}
          onClick={() => {
            try {
              const file = outline(p, t),
                a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([file], { type: "application/json" }),
              );
              a.download = "Touchline-" + p.date + ".json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 10000);
              warn("");
            } catch {
              warn(
                t(
                  "Проверьте название, группу, дату и блоки (1–100, до 500 КБ).|Check title, group, date and blocks (1–100, up to 500 KB).",
                ),
              );
            }
          }}
        >
          {t("Вернуть план в Coach App|Return plan to Coach App")}
        </button>
        {error && <p role="alert">{error}</p>}
      </details>
    </>
  );
}
export function Month({
  date,
  day,
  data,
  t,
}: {
  date: string;
  day: (s: string) => void;
  data: Data;
  t: T;
}) {
  const first = date.slice(0, 8) + "01",
    start = (new Date(first + "T12:00Z").getUTCDay() + 6) % 7;
  return (
    <details className="workshop">
      <summary>
        {t("Месяц|Month")} ·{" "}
        {new Date(date + "T12:00Z").toLocaleDateString(t("ru|en"), {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })}
      </summary>
      <div className="tools">
        <button onClick={() => day(offset(first, -1))}>←</button>
        {t("Планы / проведено|Plans / completed")}
        <button onClick={() => day(offset(first, 32).slice(0, 8) + "01")}>
          →
        </button>
      </div>
      <div className="monthGrid">
        {t("Пн Вт Ср Чт Пт Сб Вс|Mo Tu We Th Fr Sa Su")
          .split(" ")
          .map((s) => (
            <b key={s}>{s}</b>
          ))}
        {Array.from({ length: 31 }, (_, i) => {
          const v = offset(first, i);
          if (v.slice(0, 7) !== date.slice(0, 7)) return null;
          const a = data.plans.filter((p) => p.date === v).length,
            b = data.log.filter((p) => p.date === v).length;
          return (
            <button
              key={v}
              style={!i ? { gridColumnStart: start + 1 } : undefined}
              className={v === date ? "active" : ""}
              onClick={() => day(v)}
            >
              {i + 1}
              <small>{a || b ? a + " / " + b : "·"}</small>
            </button>
          );
        })}
      </div>
    </details>
  );
}
