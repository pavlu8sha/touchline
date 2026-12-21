import { ask } from "./ask";
import { useEffect, useRef, useState } from "react";
import { Clapperboard, Copy, Play, Plus, Square, Trash2 } from "lucide-react";
import { today, uid, type Data, type Plan } from "./data";
import {
  clock,
  digest,
  episode,
  review,
  seconds,
  sorted,
  tags,
  youtube,
  type Review,
} from "./review";
import type { T } from "./Editor";

type Player = {
  time: () => number;
  seek: (s: number) => void;
  play: () => void;
  pause: () => void;
};
type YTPlayer = {
  getCurrentTime: () => number;
  seekTo: (s: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
};
declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        options: Record<string, unknown>,
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}
let api: Promise<void> | undefined;
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve();
  api ??= new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = undefined;
      reject(Error("offline"));
    };
    document.head.append(s);
  });
  return api;
}

function YouTubeView({
  video,
  start,
  ready,
  t,
}: {
  video: string;
  start: number;
  ready: (p: Player | null) => void;
  t: T;
}) {
  const host = useRef<HTMLDivElement>(null),
    [failed, fail] = useState(false);
  useEffect(() => {
    let player: YTPlayer | undefined,
      live = true;
    fail(false);
    loadYouTube()
      .then(() => {
        if (!live || !host.current) return;
        const el = document.createElement("div");
        host.current.replaceChildren(el);
        player = new window.YT!.Player(el, {
          videoId: video,
          host: "https://www.youtube-nocookie.com",
          playerVars: { start, playsinline: 1, rel: 0 },
          events: {
            onReady: () =>
              live &&
              ready({
                time: () => player!.getCurrentTime() || 0,
                seek: (s) => player!.seekTo(s, true),
                play: () => player!.playVideo(),
                pause: () => player!.pauseVideo(),
              }),
          },
        });
      })
      .catch(() => live && fail(true));
    return () => {
      live = false;
      ready(null);
      player?.destroy();
    };
  }, [video]);
  return failed ? (
    <p className="warn">
      {t(
        "YouTube недоступен. Проверьте сеть. Метки и заметки можно править и без видео.|YouTube is unavailable. Check the connection. Marks and notes stay editable without video.",
      )}
    </p>
  ) : (
    <div className="screen" ref={host} />
  );
}

function FileView({
  r,
  ready,
  t,
}: {
  r: Review;
  ready: (p: Player | null) => void;
  t: T;
}) {
  const [url, setUrl] = useState(""),
    [other, warn] = useState(false),
    ref = useRef<HTMLVideoElement>(null);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    const v = ref.current;
    if (!url || !v) return ready(null);
    ready({
      time: () => v.currentTime,
      seek: (s) => (v.currentTime = s),
      play: () => void v.play().catch(() => {}),
      pause: () => v.pause(),
    });
    return () => ready(null);
  }, [url]);
  if (r.source.kind !== "file") return null;
  const { name, size } = r.source;
  return (
    <>
      {url ? (
        <video ref={ref} className="screen" src={url} controls playsInline />
      ) : (
        <p>
          {t(
            "Видео хранится только на вашем устройстве. Выберите файл, чтобы смотреть метки.|The video stays on your device. Choose the file to watch the marks.",
          )}{" "}
          <b>{name}</b>
        </p>
      )}
      <label className="pick">
        {t("Файл видео|Video file")}
        <input
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            warn(f.name !== name || f.size !== size);
            setUrl(URL.createObjectURL(f));
          }}
        />
      </label>
      {other && (
        <small className="warn">
          {t(
            "Это другой файл. Метки могут не совпасть с эпизодами.|This is a different file. Marks may not match.",
          )}
        </small>
      )}
    </>
  );
}

export function Analysis({
  data,
  t,
  commit,
  toPlan,
}: {
  data: Data;
  t: T;
  commit: (p: Partial<Data>) => boolean;
  toPlan: (block: Plan["blocks"][number]) => void;
}) {
  const list = data.reviews ?? [];
  const [openId, choose] = useState(""),
    [link, setLink] = useState(""),
    [title, setTitle] = useState(""),
    [error, setError] = useState(""),
    [tag, setTag] = useState(0),
    [note, setNote] = useState(""),
    [only, setOnly] = useState(-1),
    [running, run] = useState(false),
    [player, setPlayer] = useState<Player | null>(null),
    [manual, setManual] = useState(""),
    [start, setStart] = useState(0);
  const r = list.find((x) => x.id === openId);
  function setOpen(id: string) {
    choose(id);
    setOnly(-1);
    setManual("");
    setNote("");
  }
  const marks = r
    ? sorted(r.marks).filter((m) => only < 0 || m.tag === only)
    : [];
  function save(next: Review[]) {
    return commit({ reviews: next });
  }
  function update(patch: Partial<Review>) {
    if (!r) return;
    save(
      list.map((x) => (x.id === r.id ? review.parse({ ...x, ...patch }) : x)),
    );
  }
  function create(source: Review["source"], name: string) {
    const item: Review = {
      id: uid(),
      title: title.trim() || name,
      team: "",
      date: today(),
      source,
      marks: [],
      summary: "",
    };
    if (save([item, ...list])) {
      setOpen(item.id);
      setLink("");
      setTitle("");
      setError("");
    }
  }
  function mark() {
    if (!r) return;
    const at = player ? player.time() : seconds(manual);
    if (at === null || at === undefined || !Number.isFinite(at)) {
      setError(t("Укажите время, например 12:30|Enter a time, e.g. 12:30"));
      return;
    }
    setError("");
    update({
      marks: [
        ...r.marks,
        { id: uid(), at: Math.round(at * 10) / 10, tag, note: note.trim() },
      ],
    });
    setNote("");
    setManual("");
  }
  useEffect(() => {
    if (!running || !player || !marks.length) return;
    let i = 0,
      win = episode(marks[0]);
    player.seek(win.from);
    player.play();
    const id = setInterval(() => {
      if (player.time() < win.to) return;
      i++;
      if (i >= marks.length) {
        player.pause();
        run(false);
        return;
      }
      win = episode(marks[i]);
      player.seek(win.from);
    }, 250);
    return () => clearInterval(id);
  }, [running, player]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.key.toLowerCase() === "m" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) &&
        r &&
        player
      ) {
        e.preventDefault();
        mark();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (!r)
    return (
      <div className="analysis">
        <section className="academy">
          <Clapperboard />
          <h2>{t("Разбор видео|Video review")}</h2>
          <span>
            {t(
              "Вставьте ссылку на матч на YouTube или откройте видео с устройства. Ставьте метки с заметками, пересматривайте эпизоды и переносите выводы в план. Видеофайл никуда не загружается.|Paste a YouTube link or open a video from this device. Add notes at moments, replay episodes and send conclusions to the plan. Video files are never uploaded.",
            )}
          </span>
        </section>
        <form
          className="newReview"
          onSubmit={(e) => {
            e.preventDefault();
            const y = youtube(link);
            if (!y)
              return setError(
                t(
                  "Не похоже на ссылку YouTube|This does not look like a YouTube link",
                ),
              );
            setStart(y.start);
            create({ kind: "youtube", video: y.video }, "YouTube " + y.video);
          }}
        >
          <input
            aria-label={t("Название разбора|Review title")}
            placeholder={t(
              "Название, например U12 · финал|Title, e.g. U12 final",
            )}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="pair">
            <input
              aria-label={t("Ссылка YouTube|YouTube link")}
              placeholder="https://youtu.be/…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <button className="lime" disabled={!link.trim()}>
              <Plus />
              {t("Разобрать|Review")}
            </button>
          </div>
          <label className="pick">
            {t("Или видео с устройства|Or a video from this device")}
            <input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  create(
                    { kind: "file", name: f.name.slice(0, 300), size: f.size },
                    f.name.replace(/\.[^.]+$/, ""),
                  );
              }}
            />
          </label>
          {error && <small className="warn">{error}</small>}
        </form>
        {list.map((x) => (
          <article key={x.id} className="reviewItem">
            <button onClick={() => setOpen(x.id)}>
              <b>{x.title}</b>
              <small>
                {[
                  x.team,
                  x.date,
                  x.source.kind === "youtube" ? "YouTube" : x.source.name,
                  x.marks.length + " " + t("меток|marks"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </button>
          </article>
        ))}
      </div>
    );

  return (
    <div className="analysis">
      <div className="flex">
        <button
          onClick={() => {
            run(false);
            setOpen("");
            setError("");
          }}
        >
          ← {t("Все разборы|All reviews")}
        </button>
        <button
          aria-label={t("Удалить разбор|Delete review")}
          onClick={async () =>
            (await ask(
              t,
              "Удалить разбор и метки?|Delete review and marks?",
              "Удалить|Delete",
              true,
            )) &&
            save(list.filter((x) => x.id !== r.id)) &&
            setOpen("")
          }
        >
          <Trash2 />
        </button>
      </div>
      <div className="pair">
        <input
          aria-label={t("Название разбора|Review title")}
          value={r.title}
          onChange={(e) => update({ title: e.target.value })}
        />
        <input
          aria-label={t("Группа|Team")}
          placeholder={t("Группа|Team")}
          value={r.team}
          onChange={(e) => update({ team: e.target.value })}
        />
      </div>
      {r.source.kind === "youtube" ? (
        <YouTubeView
          video={r.source.video}
          start={start}
          ready={setPlayer}
          t={t}
        />
      ) : (
        <FileView r={r} ready={setPlayer} t={t} />
      )}
      <div className="markBar">
        <div className="tools">
          {tags.map((s, i) => (
            <button
              key={s}
              type="button"
              className={tag === i ? "chip selected" : "chip"}
              onClick={() => setTag(i)}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div className="pair">
          {!player && (
            <input
              aria-label={t("Время|Time")}
              placeholder="12:30"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
          )}
          <input
            aria-label={t("Заметка к метке|Mark note")}
            placeholder={t(
              "Что произошло и что исправить|What happened and what to fix",
            )}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                mark();
              }
            }}
          />
          <button className="lime" onClick={mark}>
            <Plus />
            {t("Метка|Mark")}
            {player && <kbd aria-hidden="true">M</kbd>}
          </button>
        </div>
        {error && <small className="warn">{error}</small>}
      </div>
      <div className="tools">
        <select
          aria-label={t("Фильтр меток|Mark filter")}
          value={only}
          onChange={(e) => setOnly(+e.target.value)}
        >
          <option value={-1}>{t("Все метки|All marks")}</option>
          {tags.map((s, i) => (
            <option key={s} value={i}>
              {t(s)}
            </option>
          ))}
        </select>
        <button
          disabled={!player || !marks.length}
          onClick={() => run(!running)}
        >
          {running ? <Square /> : <Play />}
          {running ? t("Стоп|Stop") : t("Эпизоды подряд|Play episodes")}
        </button>
        <small>
          {marks.length} / {r.marks.length}
        </small>
      </div>
      <ol className="marks">
        {marks.map((m) => (
          <li key={m.id}>
            <button
              className="at"
              disabled={!player}
              onClick={() => {
                player?.seek(episode(m, 3).from);
                player?.play();
              }}
            >
              {clock(m.at)}
            </button>
            <select
              aria-label={t("Тип|Type")}
              value={m.tag}
              onChange={(e) =>
                update({
                  marks: r.marks.map((x) =>
                    x.id === m.id ? { ...x, tag: +e.target.value } : x,
                  ),
                })
              }
            >
              {tags.map((s, i) => (
                <option key={s} value={i}>
                  {t(s)}
                </option>
              ))}
            </select>
            <input
              aria-label={t("Заметка|Note")}
              value={m.note}
              onChange={(e) =>
                update({
                  marks: r.marks.map((x) =>
                    x.id === m.id ? { ...x, note: e.target.value } : x,
                  ),
                })
              }
            />
            <button
              aria-label={t("Удалить метку|Delete mark")}
              onClick={() =>
                update({ marks: r.marks.filter((x) => x.id !== m.id) })
              }
            >
              <Trash2 />
            </button>
          </li>
        ))}
      </ol>
      {!r.marks.length && (
        <p className="empty">
          {t(
            "Запустите видео и нажмите «Метка» в нужный момент.|Play the video and press Mark at the moment.",
          )}
        </p>
      )}
      <label>
        {t("Выводы и задачи на тренировку|Conclusions and training focus")}
        <textarea
          value={r.summary}
          onChange={(e) => update({ summary: e.target.value })}
        />
      </label>
      <div className="tools">
        <button
          className="dark"
          disabled={!r.summary.trim() && !marks.length}
          onClick={() =>
            toPlan({
              min: 10,
              phase: t("Разбор видео|Video review") + " · " + r.title,
              note: digest(r, t, only < 0 ? undefined : only),
            })
          }
        >
          <Plus />
          {t("В план занятия|Add to session plan")}
        </button>
        <button
          disabled={!r.summary.trim() && !marks.length}
          onClick={() =>
            navigator.clipboard
              ?.writeText(
                r.title + "\n" + digest(r, t, only < 0 ? undefined : only),
              )
              .catch(() => {})
          }
        >
          <Copy />
          {t("Копировать текст|Copy text")}
        </button>
      </div>
    </div>
  );
}
