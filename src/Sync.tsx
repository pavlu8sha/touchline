import { ask } from "./ask";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validate, type Data } from "./data";
import { decide } from "./sync";
import type { T } from "./Editor";
export function Sync({
  data,
  user,
  db,
  t,
  apply,
  enabled,
  toggle,
  blocked,
  reportCloud,
  currentActor,
}: {
  reportCloud: (s: string) => void;
  currentActor: () => boolean;
  data: Data;
  user: string;
  db: SupabaseClient;
  t: T;
  apply: (d: Data) => boolean;
  enabled: boolean;
  toggle: (v: boolean) => void;
  blocked: boolean;
}) {
  const latest = useRef({ data, apply, blocked });
  latest.current = { data, apply, blocked };
  const [status, set] = useState("");
  const [retry, again] = useState(0);
  const [, setRevision] = useState(0);
  const base = useRef<string | null>(null);
  const dirty =
    enabled && base.current !== null && base.current !== JSON.stringify(data);
  const message =
    dirty && status === "Синхронизировано|Synced"
      ? "Ожидает отправки|Pending upload"
      : status;
  useEffect(() => { if (currentActor()) reportCloud(message); }, [message, reportCloud, currentActor]);

  useEffect(() => {
    if (!enabled || !currentActor()) return;
    let active = true,
      timer = 0;
    const current = () => active && currentActor();
    const tick = async () => {
      try {
        if (!current()) return;
        if (latest.current.blocked) {
          set("Ожидание закрытия редактора|Waiting for editor to close");
          return;
        }
        const { data: auth, error: err } = await db.auth.getUser();
        if (!current()) return;
        if (err || auth.user?.id !== user) throw Error();
        const { data: row, error } = await db
          .from("touchline_backups")
          .select("revision,payload")
          .eq("owner", user)
          .maybeSingle();
        if (!current() || latest.current.blocked) return;
        if (error) throw error;
        const local = latest.current.data;
        const action = decide(base.current, local, row);
        if (action === "conflict") {
          set(
            "Версии различаются. Скачайте локальную копию, проверьте облако и вручную выберите версию.|Versions differ. Download a local copy, check the cloud and choose a version manually.",
          );
          toggle(false);
          return;
        }
        let saved = local;
        if (!current()) return;
        if (action === "pull") {
          saved = validate(row!.payload);
          if (!latest.current.apply(saved)) {
            toggle(false);
            set("Ошибка локального сохранения|Local save failed");
            return;
          }
        }
        if (!current()) return;
        if (action === "push") {
          const table = db.from("touchline_backups");
          const { error } = await (
            row
              ? table
                  .update({ payload: local, revision: row.revision + 1 })
                  .eq("owner", user)
                  .eq("revision", row.revision)
              : table.insert({ owner: user, payload: local, revision: 1 })
          )
            .select("revision")
            .single();
          if (!current()) return;
          if (error) throw error;
        }
        base.current = JSON.stringify(validate(saved));
        setRevision(row?.revision ?? 0);
        set("Синхронизировано|Synced");
      } catch {
        if (current())
          set(
            "Ошибка связи или версии. Повтор через 15 секунд.|Connection or version error. Retrying in 15 seconds.",
          );
      } finally {
        if (current()) timer = window.setTimeout(tick, 15000);
      }
    };
    void tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled, user, db, retry, currentActor]);
  return (
    <section className="workshop">
      <b>{t("Синхронизация устройств|Device sync")}</b>
      <p>
        {t(
          "Каждые 15 секунд, пока приложение открыто. Включайте на личном устройстве. После перезагрузки включите заново.|Every 15 seconds while open. Personal devices only. Enable again after reload.",
        )}
      </p>
      <div className="tools">
        <button
          onClick={async () => {
            if (!currentActor()) return;
            if (
              !enabled &&
              !(await ask(
                t,
                "Синхронизировать все планы, журнал и черновик с этим аккаунтом?|Sync all plans, history and drafts with this account?",
                "Синхронизировать|Sync",
              ))
            )
              return;
            if (!currentActor()) return;
            base.current = null;
            set(enabled ? "Остановлено|Stopped" : "Проверка…|Checking…");
            toggle(!enabled);
          }}
        >
          {t(
            enabled
              ? "Остановить|Stop sync"
              : "Включить синхронизацию|Enable sync",
          )}
        </button>
        {enabled && (
          <button onClick={() => again((n) => n + 1)}>
            {t("Обновить сейчас|Sync now")}
          </button>
        )}
      </div>
      <p role="status">{t(message)}</p>
    </section>
  );
}
