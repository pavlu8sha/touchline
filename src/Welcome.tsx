import { useState } from "react";
import { academy } from "./academy";
import { Replay } from "./Replay";
import "./welcome.css";
export function Welcome() {
  const [en, lang] = useState(false);
  const t = (s: string) => s.split("|")[+en] ?? s;
  const account = !!(
    import.meta.env.VITE_SUPABASE_URL &&
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  );
  const open = "?studio=1" + (en ? "&lang=en" : "");
  return (
    <div className="welcome">
      <header>
        <b>
          <img src="./192.png" alt="" />
          Touchline
        </b>
        <button onClick={() => lang(!en)}>{en ? "Русский" : "English"}</button>
      </header>
      <div className="intro">
        <section>
          <h1>{t("От замысла до поля|From idea to pitch")}</h1>
          <p>
            {t(
              "Нарисуйте упражнение, покажите игрокам движение в 3D и соберите конспект на поле.|Draw a drill, show the movement in 3D and build a pitchside plan.",
            )}
          </p>
          <a href={open}>{t("Открыть студию|Open studio")}</a>
        </section>
        <div>
          <h3>{t("Стенка · 2 против 1|Wall pass · 2 v 1")}</h3>
          <Replay d={academy[0]} t={t} />
        </div>
      </div>
      <h2>{t("Выберите формат работы|Choose your workspace")}</h2>
      <div className="tiers">
        <section>
          <h2>Studio</h2>
          <b>{t("Бесплатно|Free")}</b>
          <p>
            {t(
              "Доска 2D и 3D, 25 упражнений Академии с восемью вариантами, планы и журнал на устройстве.|2D and 3D board, 25 Academy drills with eight variations each, local plans and history.",
            )}
          </p>
          <a href={open}>
            {t("Начать без регистрации|Start without signing up")}
          </a>
        </section>
        <section>
          <h2>Pro</h2>
          <b>{t("14 дней без карты|14 days without a card")}</b>
          <p>
            {t(
              "Контрольная копия в дополнение к синхронизации. Без автопродления. Цена после пилота пока не определена.|A separate recovery point alongside sync. No auto-renewal. Post-pilot price to be confirmed.",
            )}
          </p>
          {account ? (
            <a href={open + "&account=1"}>
              {t("Регистрация или вход|Register or sign in")}
            </a>
          ) : (
            <small>
              {t(
                "В этой сборке облако отключено.|Cloud disabled in this build.",
              )}
            </small>
          )}
        </section>
      </div>
    </div>
  );
}
