import { useState } from "react";
import { Folder as Icon, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { ask } from "./ask";
import type { Data, Drill } from "./data";
import type { T } from "./Editor";
import { freeName, most, toggle } from "./folders.ts";

type Commit = (change: Partial<Data>) => boolean;
const taken =
  "Введите название, которого ещё нет.|Enter a name that is not used yet.";

/** Folder chips above the library, with rename and delete for the open one. */
export function FolderBar({
  data,
  list,
  current,
  open,
  t,
  commit,
  undoable,
}: {
  data: Data;
  list: Drill[];
  current: string;
  open: (id: string) => void;
  t: T;
  commit: Commit;
  undoable: (change: Partial<Data>, text: string) => void;
}) {
  const [name, setName] = useState<string>(),
    [error, warn] = useState(false);
  const folders = data.folders ?? [],
    here = folders.find((f) => f.id === current);
  if (!folders.length) return null;
  const known = new Set(list.map((d) => d.id));
  return (
    <div className="tools chips folderBar">
      {folders.map((f) => (
        <button
          key={f.id}
          className={f.id === current ? "chip selected" : "chip"}
          aria-pressed={f.id === current}
          onClick={() => {
            setName(undefined);
            warn(false);
            open(f.id === current ? "" : f.id);
          }}
        >
          <Icon />
          {f.name} · {f.drills.filter((id) => known.has(id)).length}
        </button>
      ))}
      {here && name === undefined && (
        <>
          <button
            aria-label={t("Переименовать папку|Rename folder")}
            onClick={() => setName(here.name)}
          >
            <Pencil />
          </button>
          <button
            aria-label={t("Удалить папку|Delete folder")}
            onClick={async () => {
              if (
                !(await ask(
                  t,
                  "Удалить папку? Сами схемы останутся в каталоге.|Delete the folder? Its drills stay in the library.",
                  "Удалить|Delete",
                  true,
                ))
              )
                return;
              open("");
              undoable(
                { folders: folders.filter((f) => f.id !== here.id) },
                t("Папка удалена|Folder deleted"),
              );
            }}
          >
            <Trash2 />
          </button>
        </>
      )}
      {here && name !== undefined && (
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            const free = freeName(folders, name, here.id);
            if (!free) return warn(true);
            if (
              commit({
                folders: folders.map((f) =>
                  f.id === here.id ? { ...f, name: free } : f,
                ),
              })
            ) {
              warn(false);
              setName(undefined);
            }
          }}
        >
          <input
            autoFocus
            aria-label={t("Название папки|Folder name")}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button>{t("Сохранить|Save")}</button>
        </form>
      )}
      {error && <p role="alert">{t(taken)}</p>}
    </div>
  );
}

/** Where a drill is filed, inside its card. */
export function FolderPicker({
  data,
  drill,
  t,
  commit,
}: {
  data: Data;
  drill: string;
  t: T;
  commit: Commit;
}) {
  const [name, setName] = useState(""),
    [error, warn] = useState(false);
  const folders = data.folders ?? [],
    inside = folders.filter((f) => f.drills.includes(drill));
  return (
    <details className="workshop folderPicker">
      <summary>
        {t("Папки|Folders")}
        {!!inside.length && ": " + inside.map((f) => f.name).join(", ")}
      </summary>
      <div className="tools chips">
        {folders.map((f) => {
          const on = f.drills.includes(drill);
          return (
            <button
              key={f.id}
              className={on ? "chip selected" : "chip"}
              aria-pressed={on}
              disabled={!on && f.drills.length >= 1000}
              onClick={() => commit({ folders: toggle(folders, f.id, drill) })}
            >
              <Icon />
              {f.name}
            </button>
          );
        })}
      </div>
      {folders.length < most && (
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            const free = freeName(folders, name);
            if (!free) return warn(true);
            warn(false);
            if (
              commit({
                folders: [
                  ...folders,
                  { id: crypto.randomUUID(), name: free, drills: [drill] },
                ],
              })
            )
              setName("");
          }}
        >
          <input
            aria-label={t("Новая папка|New folder")}
            placeholder={t("Новая папка|New folder")}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button>
            <FolderPlus />
            {t("Создать|Create")}
          </button>
        </form>
      )}
      {error && <p role="alert">{t(taken)}</p>}
    </details>
  );
}
