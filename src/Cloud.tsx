import { backupBytes, backupLimit } from "./backup";
import { ask } from "./ask";
import { Profile } from "./Profile";
import { Sync } from "./Sync";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect, useRef, useCallback } from "react";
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
  invalidateRestore,
}: {
  data: Data;
  t: T;
  reportCloud: (s: string) => void;
  apply: (d: Data) => boolean;
  blocked: boolean;
  restore: (value: Data, current: () => boolean) => void;
  invalidateRestore: () => void;
}) {
  const [sync, toggle] = useState(false);
  const [stamp, timestamp] = useState<string>();
  const [snapshot, remember] = useState<Data>();
  const [preview, show] = useState(false);
  const [online, connected] = useState(navigator.onLine);
  const latest = useRef({ data, blocked, apply, restore, invalidateRestore, reportCloud });
  latest.current = { data, blocked, apply, restore, invalidateRestore, reportCloud };
  function clear() {
    version(null);
    timestamp(undefined);
    remember(undefined);
    show(false);
  }
  useEffect(() => {
    const update = () => connected(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const owner = useRef("");
  const generation = useRef(0);
  const alive = useRef(true);
  const running = useRef<number | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [identity, account] = useState("");
  const [message, msg] = useState(""),
    [email, set] = useState(""),
    [user, id] = useState(""),
    [rev, version] = useState<number | null>(null),
    [busy, wait] = useState(false);
  useEffect(() => {
    alive.current = true;
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, s) => {
      if (owner.current === (s?.user.id ?? "")) return;
      // Invalidate A synchronously, even if React has not remounted the children.
      owner.current = s?.user.id ?? "";
      generation.current++;
      running.current = null;
      setEpoch(generation.current);
      latest.current.invalidateRestore();
      latest.current.reportCloud("");
      wait(false);
      toggle(false);
      msg("");
      id(owner.current);
      account(s?.user.email ?? "");
      clear();
    });
    return () => {
      alive.current = false;
      generation.current++;
      data.subscription.unsubscribe();
    };
  }, []);
  const currentActor = useCallback(() => alive.current && owner.current === user && generation.current === epoch, [user, epoch]);
  const guardedApply = (value: Data) => currentActor() && latest.current.apply(value);
  const guardedRestore = (value: Data) => { if (currentActor()) latest.current.restore(value, currentActor); };
  const guardedReport = (value: string) => { if (currentActor()) latest.current.reportCloud(value); };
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
    if (!currentActor() || running.current !== null) return;
    running.current = epoch;
    const current = () => currentActor() && running.current === epoch;
    wait(true);
    msg("");
    try {
      if (action === "login" || action === "signup") {
        const { error } = await db.auth.signInWithOtp({
          email: email.trim(),
          options: {
            shouldCreateUser: action === "signup",
            emailRedirectTo:
              location.origin + location.pathname + "?studio=1&account=1",
          },
        });
        if (!current()) return;
        if (error) throw error;
        msg(t("Откройте ссылку в почте.|Check your email."));
        return;
      }
      if (action === "logout") {
        const { error } = await db.auth.signOut({ scope: "local" });
        if (error) throw error;
        return;
      }
      const { data: session, error: err } = await db.auth.getUser();
      if (!current()) return;
      if (err || session.user?.id !== user) throw err ?? Error();
      if (action === "delete") {
        if (
          !(await ask(
            t,
            "Удалить аккаунт, профиль и все облачные копии навсегда? Локальная библиотека останется.|Permanently delete your account, profile and all cloud copies? The local library will remain.",
            "Удалить навсегда|Delete permanently",
            true,
          )) ||
          !current()
        )
          return;
        const { error } = await db.rpc("touchline_delete_self", {
          expected_owner: user,
        });
        if (error) throw error;
        if (!current()) return;
        clear();
        await db.auth.signOut({ scope: "local" });
        // Only the intended transition to the signed-out state may report success.
        if (!current() && (owner.current !== "" || generation.current !== epoch + 1)) return;
        msg(
          t(
            "Аккаунт удалён. Локальные данные сохранены.|Account deleted. Local data retained.",
          ),
        );
        return;
      }
      if (action === "backup") {
        if (backupBytes(data) > backupLimit) {
          msg(
            t(
              "Копия больше 5 МБ. Скачайте локальную копию и уменьшите библиотеку.|Backup exceeds 5 MB. Download a local copy and reduce the library size.",
            ),
          );
          return;
        }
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
        if (
          !current() ||
          latest.current.data !== data ||
          latest.current.blocked
        )
          throw Error();
        const table = db.from("touchline_backups");
        const { error, data: saved } = await (
          rev
            ? table
                .update({ payload: data, revision: rev + 1 })
                .eq("owner", user)
                .eq("revision", rev)
            : table.insert({ owner: user, payload: data, revision: 1 })
        )
          .select("revision,saved_at")
          .single();
        if (error) throw error;
        if (!current()) return;
        version(saved.revision);
        timestamp(saved.saved_at);
        remember(data);
        show(false);
        msg(t("Копия сохранена|Backup saved"));
        return;
      }
      const { data: row, error } = await db
        .from("touchline_backups")
        .select("revision,payload,saved_at")
        .eq("owner", user)
        .maybeSingle();
      if (error) throw error;
      if (!current()) return;
      version(row?.revision ?? 0);
      timestamp(row?.saved_at);
      const remote = row ? validate(row.payload) : undefined;
      remember(remote);
      show(!!remote && action === "restore");
      if (action === "replace") {
        if (
          !remote ||
          row?.revision !== rev ||
          latest.current.blocked ||
          data !== latest.current.data
        )
          throw Error();
        if (
          !(await ask(
            t,
            "Заменить библиотеку на устройстве? Сначала скачаем её копию.|Replace the device library? A copy will download first.",
            "Заменить|Replace",
          ))
        )
          return;
        if (
          !current() ||
          latest.current.blocked ||
          data !== latest.current.data
        )
          return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data)], { type: "application/json" }),
        );
        a.download = "Touchline-before-restore.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        // The host commit merges partial drafts. Clear absent optional keys on full restore.
        const cleared = Object.fromEntries(
          Object.keys(data).map((k) => [k, undefined]),
        );
        if (!guardedApply({ ...cleared, ...remote })) throw Error();
        show(false);
        msg(t("Библиотека восстановлена|Library restored"));
        return;
      }
      msg(
        row
          ? t("Версия|Revision") + " " + row.revision
          : t("Копии пока нет|No backup yet"),
      );
    } catch (error) {
      if (!current()) return;
      clear();
      const code = (error as { code?: string })?.code;
      if (code === "23514")
        return msg(
          t(
            "Проверьте формат копии и лимит 5 МБ.|Check backup format and 5 MB limit.",
          ),
        );
      if (["23505", "PGRST116", "40001"].includes(code ?? ""))
        return msg(
          t(
            "Версия изменилась на другом устройстве. Проверьте копию снова.|Changed on another device. Check the backup again.",
          ),
        );
      if (
        user &&
        [401, 403].includes((error as { status?: number })?.status ?? 0)
      )
        return msg(
          t(
            "Сессия истекла. Выйдите и войдите снова.|Session expired. Sign out and sign in again.",
          ),
        );
      msg(
        t(
          "Ошибка доступа или версия изменилась. Проверьте подключение и повторите.|Access failed or revision changed. Check connection and retry.",
        ),
      );
    } finally {
      if (current()) { running.current = null; wait(false); }
    }
  }
  return (
    <fieldset disabled={busy}>
      <legend>{t("Облако|Cloud")}</legend>
      {user && (
        <Sync
          key={`sync-${user}-${epoch}`}
          {...{ db, user, data, t, blocked, currentActor }}
          apply={guardedApply}
          reportCloud={guardedReport}
          enabled={sync}
          toggle={(v) => {
            if (!currentActor()) return;
            toggle(v);
            clear();
            msg("");
          }}
        />
      )}
      <b>{identity}</b>
      {!online && (
        <p role="status">
          {t(
            "Нет сети. Продолжайте работу на устройстве.|Offline. Keep working on this device.",
          )}
        </p>
      )}
      {user && !sync && (
        <>
          <p>
            {blocked
              ? t("Проверьте локальные изменения|Review local changes")
              : t("Библиотека на устройстве|Library on this device")}{" "}
            · {data.own.length} {t("упр.|drills")} · {data.plans.length}{" "}
            {t("планов|plans")}
          </p>
          <p>
            {rev === null
              ? t("Облако не проверено|Cloud not checked")
              : !snapshot
                ? t("Копии пока нет|No backup yet")
                : JSON.stringify(snapshot) === JSON.stringify(data)
                  ? t("Совпадает с проверенной копией|Matches checked backup")
                  : t("Копии различаются|Copies differ")}
            {stamp && (
              <>
                {" "}
                · {t("Последняя копия|Last backup")}{" "}
                {new Date(stamp).toLocaleString()}
              </>
            )}
          </p>
          {preview && snapshot && (
            <article>
              <b>
                {t("Облачная библиотека|Cloud library")} · v{rev}
              </b>
              <p>
                {snapshot.own.length} {t("упр.|drills")} ·{" "}
                {snapshot.plans.length} {t("планов|plans")} ·{" "}
                {snapshot.log.length} {t("занятий|sessions")}
              </p>
              <p>{snapshot.draft.title}</p>
              <ul>
                {snapshot.plans.slice(0, 3).map((p) => (
                  <li key={p.id}>{p.title}</li>
                ))}
              </ul>
              <button
                disabled={blocked || !online}
                onClick={() => run("replace")}
              >
                {t("Заменить библиотеку|Replace library")}
              </button>
              <button onClick={() => show(false)}>{t("Отмена|Cancel")}</button>
            </article>
          )}
        </>
      )}
      {sync && (
        <p>
          {t(
            "Для работы с контрольной копией сначала остановите синхронизацию.|Stop sync before using the recovery point.",
          )}
        </p>
      )}
      {user && (
        <Profile
          key={`profile-${user}-${epoch}`}
          {...{ user, db, data, t, currentActor }}
          restore={guardedRestore}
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
          <button disabled={sync || !online} onClick={() => run("check")}>
            {t("Проверить|Check")}
          </button>
          <button
            disabled={!online || preview || blocked || sync || rev === null}
            onClick={() => run("backup")}
          >
            {t("В облако|Back up")}
          </button>
          <button
            disabled={!online || blocked || sync || !rev}
            onClick={() => run("restore")}
          >
            {t("Восстановить|Restore")}
          </button>
          <button
            disabled={!online || sync || blocked}
            onClick={() => run("delete")}
          >
            {t("Удалить аккаунт|Delete account")}
          </button>
          <button onClick={() => run("logout")}>{t("Выйти|Sign out")}</button>
        </div>
      ) : (
        <>
          <input
            aria-label="Email"
            autoComplete="email"
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => set(e.target.value)}
          />
          <button
            disabled={!online || !email.trim()}
            onClick={() => run("signup")}
          >
            {t("Создать аккаунт по почте|Register by email")}
          </button>
          <button
            disabled={!online || !email.trim()}
            onClick={() => run("login")}
          >
            {t("Получить ссылку для входа|Email sign-in link")}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </fieldset>
  );
}
