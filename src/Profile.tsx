import { ask } from "./ask";
import { useState, useEffect, useRef } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validate, type Data } from "./data";
import type { T } from "./Editor";
export function Profile({
  db,
  user,
  data,
  t,
  restore,
  blocked,
  currentActor,
}: {
  db: SupabaseClient;
  user: string;
  data: Data;
  t: T;
  restore: (v: Data) => void;
  blocked: boolean;
  currentActor: () => boolean;
}) {
  const [profile, set] = useState({ display_name: "", club: "", team: "" }),
    [exists, found] = useState(false),
    [expires, trial] = useState(""),
    [copy, saved] = useState(false),
    [status, msg] = useState(""),
    [busy, wait] = useState(true),
    [ready, show] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void run("load");
    return () => {
      alive.current = false;
    };
  }, []);
  const current = () => alive.current && currentActor();
  async function run(action: string) {
    if (!current()) return;
    wait(true);
    msg("");
    try {
      const auth = await db.auth.getUser();
      if (!current()) return;
      if (auth.error || auth.data.user?.id !== user) throw Error();
      if (action === "load") {
        const [p, r, c] = await Promise.all([
          db
            .from("touchline_profiles")
            .select("display_name,club,team")
            .eq("owner", user)
            .maybeSingle(),
          db
            .from("touchline_trials")
            .select("expires_at")
            .eq("owner", user)
            .maybeSingle(),
          db
            .from("touchline_checkpoints")
            .select("owner")
            .eq("owner", user)
            .maybeSingle(),
        ]);
        if (!current()) return;
        if (p.error || r.error || c.error) throw Error();
        if (p.data)
          set({
            display_name: p.data.display_name,
            club: p.data.club,
            team: p.data.team,
          });
        found(!!p.data);
        trial(r.data?.expires_at ?? "");
        saved(!!c.data);
        show(true);
        return;
      }
      if (action === "restore") {
        const result = await db
          .from("touchline_checkpoints")
          .select("payload")
          .eq("owner", user)
          .single();
        if (!current()) return;
        if (result.error) throw Error();
        restore(validate(result.data.payload));
        return;
      }
      if (action === "trial") {
        const result = await db
          .from("touchline_trials")
          .insert({ owner: user })
          .select("expires_at")
          .single();
        if (!current()) return;
        if (result.error) throw Error();
        trial(result.data.expires_at);
        return;
      }
      const personal = action === "profile",
        value = personal ? profile : { payload: data },
        table = db.from(
          personal ? "touchline_profiles" : "touchline_checkpoints",
        );
      const result = await (
        (personal ? exists : copy)
          ? table.update(value).eq("owner", user)
          : table.insert({ owner: user, ...value })
      )
        .select("owner")
        .single();
      if (!current()) return;
      if (result.error) throw Error();
      if (personal) found(true);
      else saved(true);
      msg(t("Сохранено|Saved"));
    } catch {
      if (!current()) return;
      msg(
        t(
          "Ошибка профиля. Проверьте подключение и обновите данные.|Profile error. Check connection and reload data.",
        ),
      );
    } finally {
      if (current()) wait(false);
    }
  }
  const active = Date.parse(expires) > Date.now();
  return (
    <fieldset disabled={busy}>
      <legend>{t("Профиль тренера|Coach profile")}</legend>
      {ready && (
        <>
          {(["display_name", "club", "team"] as const).map((k, i) => (
            <label key={k}>
              {t(["Имя|Name", "Клуб|Club", "Команда|Team"][i])}
              <input
                value={profile[k]}
                maxLength={[80, 100, 60][i]}
                onChange={(e) => set({ ...profile, [k]: e.target.value })}
              />
            </label>
          ))}
          <button
            disabled={!profile.display_name.trim()}
            onClick={() => run("profile")}
          >
            {t("Сохранить профиль|Save profile")}
          </button>
          <h3>Pro · {t("Контрольная копия|Recovery point")}</h3>
          <p>
            {t(
              "Отдельная копия всей библиотеки. Синхронизация её не меняет. После окончания пробы доступно восстановление.|Separate snapshot of your library, untouched by sync. Restore remains available after expiry.",
            )}
          </p>
          {!expires ? (
            <button onClick={() => run("trial")}>
              {t("Попробовать 14 дней без карты|Try 14 days without a card")}
            </button>
          ) : (
            <p>
              {t(active ? "До |Until " : "Проба завершена |Trial ended ")}
              {new Date(expires).toLocaleString(t("ru-RU|en-GB"))}
            </p>
          )}
          {active && (
            <button
              disabled={blocked}
              onClick={async () => {
                if (
                  !copy ||
                  (await ask(
                    t,
                    "Заменить контрольную копию?|Replace recovery point?",
                    "Заменить|Replace",
                  ))
                )
                  if (current()) void run("save");
              }}
            >
              {t("Записать контрольную копию|Save recovery point")}
            </button>
          )}
          {copy && (
            <button disabled={blocked} onClick={() => run("restore")}>
              {t("Открыть контрольную копию|Open recovery point")}
            </button>
          )}
        </>
      )}
      <p role="status">{busy ? "…" : status}</p>
      {status && (
        <button onClick={() => run("load")}>
          {t("Обновить профиль|Reload profile")}
        </button>
      )}
    </fieldset>
  );
}
