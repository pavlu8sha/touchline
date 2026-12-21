import { createClient } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { validate, type Data } from "./data";
import type { T } from "./Editor";
const env = import.meta.env;
const client =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
    : null;
export function Cloud({
  data,
  t,
  restore,
}: {
  data: Data;
  t: T;
  restore: (value: Data) => void;
}) {
  const [identity, account] = useState("");
  const [message, msg] = useState(""),
    [email, set] = useState(""),
    [user, id] = useState(""),
    [rev, version] = useState<number | null>(null),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, s) => {
      id(s?.user.id ?? "");
      account(s?.user.email ?? "");
      version(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!client)
    return (
      <p>
        {t(
          "Локальный режим. Облачная копия требует отдельного проекта Supabase.|Local mode. Cloud backup requires a separate Supabase project.",
        )}
      </p>
    );
  const db = client;
  async function run(action: string) {
    wait(true);
    msg("");
    try {
      if (action === "login") {
        const { error } = await db.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        msg(t("Откройте ссылку в почте.|Check your email."));
        return;
      }
      if (action === "logout") {
        const { error } = await db.auth.signOut();
        if (error) throw error;
        return;
      }
      const { data: session, error: err } = await db.auth.getUser();
      if (err || session.user?.id !== user) throw Error();
      if (action === "backup") {
        if (rev === null) throw Error();
        if (
          rev > 0 &&
          !confirm(
            t(
              "Заменить облачную копию данными этого браузера?|Replace cloud backup with this browser’s library?",
            ),
          )
        )
          return;
        const table = db.from("touchline_backups");
        const { error } = await (
          rev
            ? table
                .update({ payload: data, revision: rev + 1 })
                .eq("owner", user)
                .eq("revision", rev)
            : table.insert({ owner: user, payload: data, revision: 1 })
        )
          .select("revision")
          .single();
        if (error) throw error;
        version(rev + 1);
        msg(t("Копия сохранена|Backup saved"));
        return;
      }
      const { data: row, error } = await db
        .from("touchline_backups")
        .select("revision,payload")
        .eq("owner", user)
        .maybeSingle();
      if (error) throw error;
      version(row?.revision ?? 0);
      if (row && action === "restore") restore(validate(row.payload));
      msg(
        row
          ? t("Версия|Revision") + " " + row.revision
          : t("Копии пока нет|No backup yet"),
      );
    } catch {
      version(null);
      msg(
        t(
          "Ошибка доступа или версия изменилась. Проверьте подключение и повторите.|Access failed or revision changed. Check connection and retry.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <b>{identity}</b>
      <p>
        {t(
          "Локальные данные остаются на устройстве после выхода. Используйте личный браузер.|Local data stays after logout. Use a personal browser.",
        )}
      </p>
      {user ? (
        <div className="tools">
          <button onClick={() => run("check")}>{t("Проверить|Check")}</button>
          <button disabled={rev === null} onClick={() => run("backup")}>
            {t("В облако|Back up")}
          </button>
          <button disabled={!rev} onClick={() => run("restore")}>
            {t("Восстановить|Restore")}
          </button>
          <button onClick={() => run("logout")}>{t("Выйти|Sign out")}</button>
        </div>
      ) : (
        <>
          <input
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => set(e.target.value)}
          />
          <button onClick={() => run("login")}>
            {t("Получить ссылку для входа|Email sign-in link")}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </fieldset>
  );
}
