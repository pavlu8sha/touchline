import { ask } from "./ask";
import { Profile } from "./Profile";
import { Sync } from "./Sync";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect, useRef } from "react";
import { validate, type Data } from "./data";
import type { T } from "./Editor";
/* Written out in full, so a build without these settings drops the library. */
const client =
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      )
    : null;
export function Cloud({
  data,
  t,
  restore,
  apply,
  blocked,
  reportCloud,
}: {
  data: Data;
  t: T;
  reportCloud: (s: string) => void;
  apply: (d: Data) => boolean;
  blocked: boolean;
  restore: (value: Data) => void;
}) {
  const [sync, toggle] = useState(false);
  const owner = useRef("");
  const [identity, account] = useState("");
  const [message, msg] = useState(""),
    [email, set] = useState(""),
    [user, id] = useState(""),
    [rev, version] = useState<number | null>(null),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, s) => {
      if (owner.current === (s?.user.id ?? "")) return;
      reportCloud("");
      owner.current = s?.user.id ?? "";
      toggle(false);
      msg("");
      id(owner.current);
      account(s?.user.email ?? "");
      version(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!client)
    return (
      <p>
        {t(
          "Всё хранится только на этом устройстве. Чтобы не потерять планы, время от времени скачивайте копию.|Everything is stored on this device only. Download a copy now and then so you do not lose your plans.",
        )}
      </p>
    );
  const db = client;
  async function run(action: string) {
    wait(true);
    msg("");
    try {
      if (action === "login" || action === "signup") {
        const { error } = await db.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: action === "signup",
            emailRedirectTo:
              location.origin + location.pathname + "?studio=1&account=1",
          },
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
      if (owner.current !== user || err || session.user?.id !== user)
        throw Error();
      if (action === "backup") {
        if (rev === null) throw Error();
        if (
          rev > 0 &&
          !(await ask(
            t,
            "Заменить облачную копию данными этого браузера?|Replace cloud backup with this browser’s library?",
            "Заменить|Replace",
          ))
        )
          return;
        if (owner.current !== user) throw Error();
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
        if (owner.current !== user) return;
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
      if (owner.current !== user) return;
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
      <legend>{t("Облако|Cloud")}</legend>
      {user && (
        <Sync
          key={user}
          {...{ db, user, data, t, apply, blocked, reportCloud }}
          enabled={sync}
          toggle={(v) => {
            toggle(v);
            version(null);
            msg("");
          }}
        />
      )}
      <b>{identity}</b>
      {sync && (
        <p>
          {t(
            "Для работы с контрольной копией сначала остановите синхронизацию.|Stop sync before using the recovery point.",
          )}
        </p>
      )}
      {user && (
        <Profile
          key={user}
          {...{ user, db, data, t, restore }}
          blocked={blocked || sync}
        />
      )}
      <p>
        {t(
          "Локальные данные остаются на устройстве после выхода. Используйте личный браузер.|Local data stays after logout. Use a personal browser.",
        )}
      </p>
      {user ? (
        <div className="tools">
          <button disabled={sync} onClick={() => run("check")}>
            {t("Проверить|Check")}
          </button>
          <button
            disabled={blocked || sync || rev === null}
            onClick={() => run("backup")}
          >
            {t("В облако|Back up")}
          </button>
          <button disabled={sync || !rev} onClick={() => run("restore")}>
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
          <button onClick={() => run("signup")}>
            {t("Создать аккаунт по почте|Register by email")}
          </button>
          <button onClick={() => run("login")}>
            {t("Получить ссылку для входа|Email sign-in link")}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </fieldset>
  );
}
