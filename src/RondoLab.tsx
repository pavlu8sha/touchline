import { useEffect, useState } from "react";
import { Replay } from "./Replay";
import { rondo } from "./rondo";
import type { T } from "./Editor";
const classic = { ...rondo, id: "rondo-classic" };
export function RondoLab({ t, back }: { t: T; back: () => void }) {
  const [cue, seek] = useState<{ seconds: number }>();
  const [status, set] = useState("loading"),
    [trial, retry] = useState(0),
    [rig, choose] = useState(true);
  useEffect(() => {
    let live = true;
    import("./stage")
      .then((stage) => stage.loadAthlete())
      .then(
        () => live && set("ready"),
        () => live && set("error"),
      );
    return () => {
      live = false;
    };
  }, [trial]);
  return (
    <section className="row rondoLab">
      <div className="tools">
        <button onClick={back}>← {t("Упражнения|Drills")}</button>
        <strong>{t(rondo.name)}</strong>
      </div>
      <p>{t(rondo.cue)}</p>
      {rig && status !== "ready" ? (
        <p role="status">
          {status === "loading" ? (
            t("Загружаем модель…|Loading model…")
          ) : (
            <button
              onClick={() => {
                set("loading");
                retry((v) => v + 1);
              }}
            >
              {t(
                "Не удалось загрузить модель. Повторить|Model unavailable. Retry",
              )}
            </button>
          )}
        </p>
      ) : (
        <>
          <Replay d={rig ? rondo : classic} t={t} cue={cue} />
          <div className="tools">
            {[0.5, 1.5, 2.5, 3.5, 4.5].map((seconds, i) => (
              <button type="button" key={i} onClick={() => seek({ seconds })}>
                {t("Пас|Pass")} {i + 1}
              </button>
            ))}
          </div>
          <div className="tools">
            {[1, 2, 3, 4, 5].map((seconds) => (
              <button
                type="button"
                key={seconds}
                onClick={() => seek({ seconds })}
              >
                {t("Приём|First touch")} {seconds}
              </button>
            ))}
            <button type="button" onClick={() => seek({ seconds: 1.2 })}>
              {t("Прессинг|Pressing")}
            </button>
            <button type="button" onClick={() => seek({ seconds: 1.75 })}>
              {t("Разворот|Turn")}
            </button>
          </div>
          {rig && (
            <p>
              <small>
                {t(
                  "В основе движений — записи CMU для удара, бега, поворота, шага в сторону и торможения. Контакт с мячом и траектория прессинга рассчитаны программно.|CMU captures drive kicks, running, turns, sidesteps and braking. Ball contact and pressing paths are procedural.",
                )}
              </small>
            </p>
          )}
        </>
      )}
      <div className="tools">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            aria-pressed={rig === v}
            className={rig === v ? "lime" : ""}
            onClick={() => choose(v)}
          >
            {t(
              v
                ? "Скелетная модель|Skeletal model"
                : "Прежняя модель|Classic model",
            )}
          </button>
        ))}
      </div>
      <small>
        {t(
          "Для сравнения поставьте видео на паузу и переключите модель. Пятый пас возвращает мяч первому игроку.|Pause and switch models to compare. The fifth pass returns the ball to the first player.",
        )}
      </small>
    </section>
  );
}
