import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Footprints,
  LayoutGrid,
  Pencil,
  StepBack,
  StepForward,
  Trash2,
} from "lucide-react";
import { ask } from "./ask";
import { useMatching } from "./Calibration";
import { uid, type Drill, type Team } from "./data";
import type { T } from "./Editor";
import { clock, type Review } from "./review";
import { Drawing } from "./Sketch";
import { colors, point, radius, width, type Point } from "./sketch";
import {
  begins,
  dropPoint,
  ends,
  follow,
  ground,
  kmh,
  measure,
  pointAt,
  setPoint,
  speedAt,
  toMotion,
  tooFast,
  usable,
  type Track,
} from "./track";
import type { Fit } from "./calibration";

/** How much of the path stays behind the player, s. */
const tail = 3;
const samples = (k: Track, time: number) => {
  const from = Math.max(begins(k), time - tail),
    n = Math.ceil((time - from) * 12);
  return Array.from(
    { length: n + 1 },
    (_, i) => follow(k, n ? from + ((time - from) * i) / n : time)!,
  );
};
const ring = (k: Track, at: Point) => ({
  id: k.id,
  kind: "ring" as const,
  points: [at],
  color: k.color,
});

/** The same rings and paths on a canvas, for the MP4. */
export function paintTracks(
  c: CanvasRenderingContext2D,
  tracks: Track[],
  time: number,
  high: number,
) {
  const { width: w, height: h } = c.canvas,
    k = Math.min(w / width, h / high);
  c.save();
  c.translate((w - width * k) / 2, (h - high * k) / 2);
  c.scale(k, k);
  for (const x of tracks) {
    const at = follow(x, time);
    if (!at) continue;
    const r = radius(ring(x, at), high);
    c.strokeStyle = colors[x.color];
    c.lineWidth = 5;
    c.lineJoin = c.lineCap = "round";
    c.globalAlpha = 0.75;
    c.beginPath();
    for (const p of samples(x, time)) c.lineTo(p[0] * width, p[1] * high);
    c.stroke();
    c.globalAlpha = 1;
    c.beginPath();
    c.ellipse(at[0] * width, at[1] * high, r, r * 0.4, 0, 0, 7);
    c.stroke();
  }
  c.restore();
}

function useTime(media: HTMLVideoElement | undefined) {
  const [time, set] = useState(0);
  useEffect(() => {
    if (!media) return;
    let id = 0;
    const loop = () => {
      set(media.currentTime);
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [media]);
  return time;
}

function Layer({
  media,
  tracks,
  editing,
  aim,
  tap,
  t,
}: {
  media: HTMLVideoElement;
  tracks: Track[];
  editing?: Track;
  aim?: {
    pins: { at: Point; label: string; now: boolean }[];
    tap: (at: Point) => void;
  };
  tap: (at: Point) => void;
  t: T;
}) {
  const time = useTime(media),
    svg = useRef<SVGSVGElement>(null),
    mask = useId().replace(/:/g, "");
  const high = Math.round(
      (width * (media.videoHeight || 9)) / (media.videoWidth || 16),
    ),
    fits = useMemo(() => {
      const known = new Map<Track["pitch"], Fit | undefined>();
      return new Map(
        tracks.map((k) => {
          if (!known.has(k.pitch)) known.set(k.pitch, usable(k.pitch));
          return [k.id, known.get(k.pitch)];
        }),
      );
    }, [tracks]),
    base = editing && fits.get(editing.id),
    lines = useMemo(() => (base ? ground(base) : []), [base]);
  const path = (p: Point[]) =>
    "M" + p.map(([x, y]) => `${x * width} ${y * high}`).join("L");
  const seen = tracks.flatMap((k) => {
    const at = follow(k, time);
    return at ? [{ k, at }] : [];
  });
  if (!editing && !seen.length) return null;
  return (
    <svg
      ref={svg}
      className={"sketch tracks" + (editing ? " editing" : "")}
      viewBox={`0 0 ${width} ${high}`}
      role="img"
      aria-label={t("Путь игрока на видео|Player path on the video")}
      onPointerDown={(e) => {
        if (!editing || e.button || !e.isPrimary) return;
        e.preventDefault();
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            svg.current!.getScreenCTM()!.inverse(),
          ),
          at = point(q.x / width, q.y / high);
        if (aim) aim.tap(at);
        else tap(at);
      }}
    >
      {lines.map((p, i) => (
        <path
          key={i}
          className="lines"
          d={path(p)}
          fill="none"
          stroke="#ffeb7b"
          strokeWidth="2"
          strokeDasharray="7 5"
          opacity=".8"
        />
      ))}
      {seen.map(({ k }) => (
        <path
          key={k.id}
          d={path(samples(k, time))}
          fill="none"
          stroke={colors[k.color]}
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity=".75"
        />
      ))}
      {editing?.points.map(([at, x, y]) => (
        <circle
          key={at}
          className="dot"
          cx={x * width}
          cy={y * high}
          r="5"
          fill="white"
          stroke="#102922"
          strokeWidth="2"
        />
      ))}
      <Drawing
        shapes={seen.map(({ k, at }) => ring(k, at))}
        height={high}
        mask={mask}
      />
      {seen.map(({ k, at }) => {
        const v = speedAt(k, fits.get(k.id), time);
        return v === undefined || v > tooFast ? null : (
          <text
            key={k.id}
            x={at[0] * width}
            y={at[1] * high + 44}
            textAnchor="middle"
            fontSize="24"
            fontWeight="800"
            fill="white"
            stroke="#000c"
            strokeWidth="6"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {kmh(v).toFixed(0)} {t("км/ч|km/h")}
          </text>
        );
      })}
      {aim?.pins.map((q) => (
        <g
          key={q.label}
          transform={`translate(${q.at[0] * width} ${q.at[1] * high})`}
        >
          <circle
            r="14"
            fill={q.now ? "#ffe01b" : "white"}
            fillOpacity=".9"
            stroke="#102922"
            strokeWidth="3"
          />
          <text y="6" textAnchor="middle" fontSize="18" fontWeight="800">
            {q.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Following players through a local video, tap by tap. */
export function useTracking({
  r,
  media,
  team,
  named,
  busy,
  save,
  start,
  toBoard,
  t,
}: {
  r?: Review;
  media?: HTMLVideoElement;
  team?: Team;
  named: (id: string) => string;
  /* Something else owns the frame, e.g. a drawing. */
  busy: boolean;
  save: (tracks: Track[] | undefined) => void;
  /* Stops playback that would fight with the steps. */
  start: () => void;
  toBoard: (d: Drill) => void;
  t: T;
}) {
  const [id, open] = useState(""),
    [step, setStep] = useState(0.5),
    [matching, match] = useState(false),
    [note, warn] = useState(""),
    [now, setNow] = useState(0);
  const tracks = r?.tracks ?? [],
    k = media && !busy ? tracks.find((x) => x.id === id) : undefined;
  useEffect(() => {
    open("");
    match(false);
    warn("");
  }, [r?.id, media]);
  const put = (next: Track) =>
    save(tracks.map((x) => (x.id === next.id ? next : x)));
  function go(time: number) {
    if (!media) return;
    media.currentTime = Math.max(
      0,
      Math.min(time, (media.duration || time) - 0.02),
    );
  }
  function finish() {
    if (k && !k.points.length) {
      const rest = tracks.filter((x) => x !== k);
      save(rest.length ? rest : undefined);
    }
    open("");
    match(false);
  }
  function edit(x: Track) {
    start();
    media?.pause();
    open(x.id);
    match(false);
    warn("");
    if (x.points.length) go(begins(x));
  }
  function create() {
    if (!media) return;
    const time = media.currentTime,
      /* The same scene is most likely seen by the same camera. */
      near = tracks
        .filter((x) => x.pitch && time > begins(x) - 30 && time < ends(x) + 30)
        .at(-1),
      item: Track = {
        id: uid(),
        color: tracks.length % 4,
        points: [],
        pitch: near?.pitch,
      };
    save([...tracks, item]);
    edit(item);
  }
  function tap(at: Point) {
    if (!k || !media || media.seeking) return;
    media.pause();
    const time = media.currentTime;
    if (!pointAt(k, time) && k.points.length >= 900)
      return warn(
        t(
          "У одного игрока может быть до 900 точек. Начните новый путь.|One player can have up to 900 points. Start a new path.",
        ),
      );
    warn("");
    put(setPoint(k, time, at));
    go(time + step);
  }
  useEffect(() => {
    if (!k || !media) return;
    const tick = () => setNow(media.currentTime);
    tick();
    media.addEventListener("seeked", tick);
    return () => media.removeEventListener("seeked", tick);
  }, [k?.id, media]);
  useEffect(() => {
    if (!k || !media) return;
    const key = (e: KeyboardEvent) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      )
        return;
      if (e.key === "ArrowLeft") go(media.currentTime - step);
      else if (e.key === "ArrowRight") go(media.currentTime + step);
      else if (e.key === "Backspace" || e.key === "Delete")
        put(dropPoint(k, media.currentTime));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const board = useMatching({
    id,
    value: k?.pitch,
    shapes: [],
    previous:
      tracks.filter((x) => x.id !== id && x.pitch?.points.length).at(-1)
        ?.pitch ?? r?.marks.filter((m) => m.pitch?.points.length).at(-1)?.pitch,
    change: (pitch) => k && put({ ...k, pitch }),
    close: () => match(false),
    t,
  });
  const facts = (x: Track) => {
    const f = usable(x.pitch),
      s = measure(x, f);
    if (!s)
      return {
        text: f
          ? t("Нужно хотя бы две точки на поле|Needs two points on the pitch")
          : t("Без разметки поля метров нет|No metres without the pitch lines"),
      };
    return {
      text: [
        s.metres.toFixed(0) + " " + t("м|m"),
        s.seconds.toFixed(1) + " " + t("с|s"),
        t("в среднем|average") + " " + kmh(s.average).toFixed(1),
        s.top !== undefined &&
          t("максимум|top") +
            " " +
            kmh(s.top).toFixed(1) +
            " " +
            t("км/ч|km/h"),
      ]
        .filter(Boolean)
        .join(" · "),
      odd: Math.max(s.average, s.top ?? 0) > tooFast,
    };
  };
  const odd = t(
    "Скорость слишком большая для человека. Проверьте точки и не двигалась ли камера.|Too fast for a person. Check the points and whether the camera moved.",
  );
  const layer = media && !busy && (
    <Layer
      media={media}
      tracks={tracks}
      editing={k}
      aim={matching ? board.aim : undefined}
      tap={tap}
      t={t}
    />
  );
  const live = k && facts(k);
  const bar = k && !matching && (
    <div className="sketchBar trackBar">
      <div className="tools">
        <button
          type="button"
          aria-label={t("Шаг назад|Step back")}
          onClick={() => go(media!.currentTime - step)}
        >
          <StepBack />
        </button>
        <b className="now">{now.toFixed(1)}</b>
        <button
          type="button"
          aria-label={t("Шаг вперёд|Step forward")}
          onClick={() => go(media!.currentTime + step)}
        >
          <StepForward />
        </button>
        <label>
          {t("Шаг|Step")}
          <select
            value={step}
            onChange={(e) => setStep(+e.target.value)}
            aria-label={t("Шаг, секунд|Step, seconds")}
          >
            {[0.2, 0.5, 1, 2].map((n) => (
              <option key={n} value={n}>
                {n} {t("с|s")}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!pointAt(k, now)}
          onClick={() => put(dropPoint(k, now))}
        >
          <Trash2 />
          {t("Убрать точку|Remove point")}
        </button>
      </div>
      <div className="tools">
        {colors.map((c, i) => (
          <button
            key={c}
            type="button"
            className="swatch"
            style={{ background: c }}
            aria-label={t("Цвет|Colour") + " " + (i + 1)}
            aria-pressed={k.color === i}
            onClick={() => put({ ...k, color: i })}
          />
        ))}
        <button type="button" onClick={() => match(true)}>
          <LayoutGrid />
          {t("Разметка поля|Pitch lines")}
          {usable(k.pitch) ? " ✓" : ""}
        </button>
        <button type="button" className="dark" onClick={finish}>
          <Check />
          {t("Готово|Done")}
        </button>
      </div>
      <p role="status">
        {t("Точек|Points")}: {k.points.length}. {live!.text}
      </p>
      {live!.odd && <small className="warn">{odd}</small>}
      <small className={note ? "warn" : ""}>
        {note ||
          t(
            "Коснитесь ног игрока, видео само шагнёт вперёд. Метры считаются, если отмечена разметка и камера не двигалась. Жёлтые линии должны лежать на линиях поля до конца пути.|Tap the player's feet, the video steps forward by itself. Metres need the pitch lines and a still camera. The yellow lines must stay on the pitch lines until the end.",
          )}
      </small>
    </div>
  );
  const panel = (
    <>
      {bar}
      {k && matching && board.panel}
    </>
  );
  const list = r?.source.kind === "file" && !r.source.image && !k && !busy && (
    <section className="trackList">
      <div className="tools">
        <button
          type="button"
          disabled={!media || tracks.length >= 22}
          onClick={create}
        >
          <Footprints />
          {t("Следить за игроком|Follow a player")}
        </button>
      </div>
      {tracks.map((x, i) => {
        const s = facts(x);
        return (
          <article key={x.id}>
            <button
              type="button"
              className="at"
              disabled={!media}
              onClick={() => {
                go(begins(x));
                void media?.play().catch(() => {});
              }}
            >
              <i style={{ background: colors[x.color] }} />
              {clock(begins(x))}–{clock(ends(x))}
            </button>
            {team?.players.length || x.player ? (
              <select
                aria-label={t("Игрок пути|Tracked player")}
                value={x.player ?? ""}
                onChange={(e) =>
                  put({ ...x, player: e.target.value || undefined })
                }
              >
                <option value="">
                  {t("Игрок|Player")} {i + 1}
                </option>
                {x.player && !team?.players.some((q) => q.id === x.player) && (
                  <option value={x.player}>{named(x.player)}</option>
                )}
                {team?.players.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
            ) : (
              <b>
                {t("Игрок|Player")} {i + 1}
              </b>
            )}
            <span className={s.odd ? "warn" : ""}>
              {s.text}
              {s.odd && ". " + odd}
            </span>
            <div className="tools">
              <button
                type="button"
                aria-label={t("Править путь|Edit path")}
                disabled={!media}
                onClick={() => edit(x)}
              >
                <Pencil />
              </button>
              <button
                type="button"
                aria-label={t("Удалить путь|Delete path")}
                onClick={async () => {
                  if (
                    !(await ask(
                      t,
                      "Удалить путь игрока?|Delete this path?",
                      "Удалить|Delete",
                      true,
                    ))
                  )
                    return;
                  const rest = tracks.filter((q) => q.id !== x.id);
                  save(rest.length ? rest : undefined);
                }}
              >
                <Trash2 />
              </button>
              <button
                type="button"
                disabled={!usable(x.pitch) || x.points.length < 2}
                onClick={() => {
                  const d = toMotion(
                    x,
                    tracks,
                    (r.title || t("Эпизод|Episode")) + " · " + clock(begins(x)),
                  );
                  if (d) toBoard(d);
                  else
                    warn(
                      t(
                        "Путь выходит за поле. Проверьте точки и разметку.|The path leaves the pitch. Check the points and the lines.",
                      ),
                    );
                }}
              >
                {t("На доску|To the board")}
                <ArrowRight />
              </button>
            </div>
          </article>
        );
      })}
      {note && (
        <small className="warn" role="alert">
          {note}
        </small>
      )}
    </section>
  );
  return { active: !!k, layer, panel, list };
}
