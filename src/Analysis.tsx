import { ask } from "./ask";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Clapperboard,
  Copy,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { today, uid, type Data, type Drill, type Plan } from "./data";
import {
  clock,
  digest,
  episode,
  review,
  seconds,
  sorted,
  still,
  tags,
  youtube,
  type Review,
} from "./review";
import type { T } from "./Editor";
import { blobs } from "./blobs";
import { reached } from "./sketch";
import { useSketch, type Media } from "./Sketch";
import { distance, toDrill } from "./calibration";
import { useMatching } from "./Calibration";

type Player = {
  time: () => number;
  seek: (s: number) => void;
  play: () => void;
  pause: () => void;
  /* The picture itself. YouTube gives none and forbids drawing over its player. */
  media?: Media;
};
/** Still frames stay in this browser, keyed by review id. */
const pictures = blobs("touchline.frames", "frames");
/** How long playback stops on a drawing, ms. */
const hold = 4000;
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

function PictureView({
  r,
  ready,
  t,
  children,
}: {
  r: Review;
  ready: (p: Player | null) => void;
  t: T;
  children?: ReactNode;
}) {
  const [url, setUrl] = useState(""),
    [lost, lose] = useState(false),
    ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let live = true;
    pictures
      .get(r.id)
      .then((b) => live && (b ? setUrl(URL.createObjectURL(b)) : lose(true)))
      .catch(() => live && lose(true));
    return () => {
      live = false;
      ready(null);
    };
  }, [r.id]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <>
      {url && (
        <div className="stage">
          <img
            ref={ref}
            className="screen"
            src={url}
            alt={r.title}
            onLoad={() =>
              ready({
                time: () => 0,
                seek: () => {},
                play: () => {},
                pause: () => {},
                media: ref.current!,
              })
            }
            onError={() => {
              ready(null);
              setUrl("");
              lose(true);
            }}
          />
          {children}
        </div>
      )}
      {lost && (
        <label className="pick">
          {t(
            "Кадра нет в этом браузере. Выберите его снова, рисунки сохранились.|This frame is not in this browser. Choose it again, the drawings are kept.",
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              pictures.put(r.id, f).catch(() => {});
              lose(false);
              setUrl(URL.createObjectURL(f));
            }}
          />
        </label>
      )}
    </>
  );
}

function FileView({
  r,
  ready,
  t,
  drawing,
  children,
}: {
  r: Review;
  ready: (p: Player | null) => void;
  t: T;
  drawing: boolean;
  children?: ReactNode;
}) {
  const [url, setUrl] = useState(""),
    [other, warn] = useState(false),
    ref = useRef<HTMLVideoElement>(null);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    const v = ref.current;
    if (!url || !v) return ready(null);
    const loaded = () =>
      ready({
        media: v.videoWidth ? v : undefined,
        time: () => v.currentTime,
        seek: (s) => (v.currentTime = s),
        play: () => void v.play().catch(() => {}),
        pause: () => v.pause(),
      });
    v.addEventListener("loadedmetadata", loaded);
    return () => {
      v.removeEventListener("loadedmetadata", loaded);
      ready(null);
    };
  }, [url]);
  if (r.source.kind !== "file") return null;
  const { name, size } = r.source;
  return (
    <>
      {url ? (
        <div className="stage">
          <video
            ref={ref}
            className="screen"
            src={url}
            controls={!drawing}
            playsInline
          />
          {children}
        </div>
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
  toBoard,
}: {
  data: Data;
  t: T;
  commit: (p: Partial<Data>) => boolean;
  toPlan: (block: Plan["blocks"][number]) => void;
  toBoard: (d: Drill) => void;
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
    [start, setStart] = useState(0),
    [drawing, setDrawing] = useState(""),
    [shown, setShown] = useState(""),
    [matching, match] = useState(false);
  const r = list.find((x) => x.id === openId);
  function setOpen(id: string) {
    choose(id);
    setOnly(-1);
    setManual("");
    setNote("");
    setDrawing("");
    setShown("");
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
    return item.id;
  }
  async function createPicture(f: File) {
    const id = create(
      {
        kind: "file",
        name: f.name.slice(0, 300),
        size: f.size,
        image: true,
      },
      f.name.replace(/\.[^.]+$/, "") || t("Кадр матча|Match frame"),
    );
    try {
      await pictures.put(id, f);
    } catch {
      setError(
        t(
          "Браузер не сохранил кадр. После перезагрузки его нужно выбрать снова.|The browser did not keep the frame. Choose it again after a reload.",
        ),
      );
    }
  }
  /** Adds a mark at this moment, or opens an existing one, for drawing. */
  function sketch(id?: string) {
    if (!r || !player?.media) return;
    run(false);
    player.pause();
    setError("");
    match(false);
    const old = r.marks.find((m) => m.id === id);
    if (old) {
      player.seek(old.at);
      setDrawing(old.id);
      return setShown(old.id);
    }
    const item = {
      id: uid(),
      at: Math.round(player.time() * 10) / 10,
      tag,
      note: note.trim(),
      /* One picture, so the pitch stays where it was. */
      pitch: still(r) ? r.marks.find((m) => m.pitch)?.pitch : undefined,
    };
    player.seek(item.at);
    update({ marks: [...r.marks, item] });
    setNote("");
    setOnly(-1);
    setDrawing(item.id);
    setShown(item.id);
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
  /* Playback stops on a frame with a drawing, shows it, then goes on. */
  const drawn = useRef(marks);
  drawn.current = marks;
  useEffect(() => {
    const v = player?.media;
    if (!(v instanceof HTMLVideoElement) || drawing) return;
    let last = v.currentTime,
      wait = 0,
      on: number | undefined;
    const clear = () => {
      window.clearTimeout(wait);
      on = undefined;
      setShown("");
    };
    const id = setInterval(() => {
      const now = v.currentTime;
      if (on !== undefined) {
        /* The coach pressed play or moved the timeline. */
        if (!v.paused || Math.abs(now - on) > 0.3) clear();
        last = now;
        return;
      }
      const hit = v.paused ? undefined : reached(drawn.current, last, now);
      last = now;
      if (!hit) return;
      v.pause();
      v.currentTime = last = on = hit.at;
      setShown(hit.id);
      wait = window.setTimeout(() => {
        clear();
        void v.play().catch(() => {});
      }, hold);
    }, 50);
    return () => {
      clearInterval(id);
      clear();
    };
  }, [player, drawing]);
  const current = r?.marks.find((m) => m.id === (drawing || shown));
  const patch = (change: Partial<Review["marks"][number]>) =>
    update({
      marks: r!.marks.map((m) =>
        m.id === current?.id ? { ...m, ...change } : m,
      ),
    });
  const pitch = useMatching({
    id: current?.id ?? "",
    value: current?.pitch,
    shapes: current?.draw ?? [],
    previous: r?.marks
      .filter((m) => m !== current && m.pitch?.points.length)
      .at(-1)?.pitch,
    change: (next) => patch({ pitch: next }),
    close: () => match(false),
    send: (pieces, p) =>
      toBoard(
        toDrill(
          pieces,
          p,
          (r!.title || t("Эпизод|Episode")) +
            (still(r!) ? "" : " · " + clock(current!.at)),
          current!.note,
        ),
      ),
    t,
  });
  const ground = pitch.fit,
    aiming = matching && !!drawing && !!current;
  const board = useSketch({
    id: drawing,
    shapes: current?.draw ?? [],
    change:
      drawing && current
        ? (draw) => patch({ draw: draw.length ? draw : undefined })
        : undefined,
    close: () => {
      setDrawing("");
      if (r && !still(r)) setShown("");
    },
    media: player?.media,
    metres: ground
      ? (a, b) => {
          const d = distance(ground, a, b);
          return d === undefined ? "" : d.toFixed(0) + " " + t("м|m");
        }
      : undefined,
    aim: aiming ? pitch.aim : undefined,
    match: () => match(true),
    name: r
      ? r.title + (current && !still(r) ? " " + clock(current.at) : "")
      : "",
    t,
  });
  const layer = current && player?.media ? board.layer : null;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.key.toLowerCase() === "m" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) &&
        r &&
        player &&
        !drawing
      ) {
        e.preventDefault();
        if (still(r)) sketch();
        else mark();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (r) return;
    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) =>
        x.type.startsWith("image/"),
      );
      if (!f) return;
      e.preventDefault();
      void createPicture(f);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });

  if (!r)
    return (
      <div className="analysis">
        <section className="academy">
          <Clapperboard />
          <h2>{t("Разбор видео|Video review")}</h2>
          <span>
            {t(
              "Вставьте ссылку на матч на YouTube или откройте видео с устройства. Ставьте метки с заметками, рисуйте поверх кадра и переносите выводы в план. Видео и кадры никуда не загружаются.|Paste a YouTube link or open a video from this device. Add notes at moments, draw over the frame and send conclusions to the plan. Videos and frames are never uploaded.",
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
          <label className="pick">
            {t(
              "Или кадр матча: файл либо снимок экрана через Ctrl+V|Or a match frame: a file, or a screenshot with Ctrl+V",
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void createPicture(f);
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
            (pictures.remove(r.id).catch(() => {}), setOpen(""))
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
      ) : still(r) ? (
        <PictureView key={r.id} r={r} ready={setPlayer} t={t}>
          {layer}
        </PictureView>
      ) : (
        <FileView key={r.id} r={r} ready={setPlayer} t={t} drawing={!!drawing}>
          {layer}
        </FileView>
      )}
      {r.source.kind === "youtube" && (
        <small>
          {t(
            "Правила YouTube не разрешают рисовать поверх плеера. Сделайте снимок экрана и откройте его как кадр матча или разберите видео с устройства.|YouTube does not allow drawing over its player. Take a screenshot and open it as a match frame, or use a video from this device.",
          )}
        </small>
      )}
      {board.bar}
      {aiming && player?.media && pitch.panel}
      <div className="markBar" hidden={!!drawing}>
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
          {!player && !still(r) && (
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
          {!still(r) && (
            <button className="lime" onClick={mark}>
              <Plus />
              {t("Метка|Mark")}
              {player && <kbd aria-hidden="true">M</kbd>}
            </button>
          )}
          {r.source.kind === "file" && (
            <button
              className={still(r) ? "lime" : ""}
              disabled={!player?.media}
              onClick={() => sketch()}
            >
              <Pencil />
              {t("Рисовать|Draw")}
            </button>
          )}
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
        {!still(r) && (
          <button
            disabled={!player || !marks.length}
            onClick={() => {
              setDrawing("");
              run(!running);
            }}
          >
            {running ? <Square /> : <Play />}
            {running ? t("Стоп|Stop") : t("Эпизоды подряд|Play episodes")}
          </button>
        )}
        <small>
          {marks.length} / {r.marks.length}
        </small>
      </div>
      <ol className="marks">
        {marks.map((m, i) => (
          <li key={m.id} className={m.id === current?.id ? "now" : ""}>
            <button
              className="at"
              disabled={!player}
              onClick={() => {
                setDrawing("");
                if (still(r)) return setShown(m.id);
                player?.seek(episode(m, 3).from);
                player?.play();
              }}
            >
              {still(r) ? i + 1 : clock(m.at)}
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
            {r.source.kind === "file" && (
              <button
                className={m.draw ? "sketched" : ""}
                aria-label={t("Рисунок|Drawing")}
                disabled={!player?.media}
                onClick={() => sketch(m.id)}
              >
                <Pencil />
              </button>
            )}
            <button
              aria-label={t("Удалить метку|Delete mark")}
              onClick={() => {
                if (m.id === drawing) setDrawing("");
                update({ marks: r.marks.filter((x) => x.id !== m.id) });
              }}
            >
              <Trash2 />
            </button>
          </li>
        ))}
      </ol>
      {!r.marks.length && (
        <p className="empty">
          {still(r)
            ? t(
                "Нажмите «Рисовать», чтобы отметить игроков, передачи и зоны на кадре.|Press Draw to mark players, passes and zones on the frame.",
              )
            : t(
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
