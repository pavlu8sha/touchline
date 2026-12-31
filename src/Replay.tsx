import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, Minus, Pause, Play, Plus } from "lucide-react";
import { Video } from "./Video";
import type { Drill } from "./data";
import type { T } from "./Editor";
import type { Look, scene } from "./scene";
import { playback } from "./spatial";

const stand: Look = { angle: 0, tilt: 38, zoom: 1, paths: true, badges: true };
/** Seconds the last picture stays before the movement starts again. */
const REST = 1.1;
const between = (low: number, n: number, high: number) =>
  Math.max(low, Math.min(high, n));

export function Replay({
  d,
  t,
  lean = false,
  cue,
}: {
  d: Drill;
  t: T;
  /** Only the picture and playback, without video export and hints. */
  lean?: boolean;
  cue?: { seconds: number };
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    slider = useRef<HTMLInputElement>(null),
    view = useRef<ReturnType<typeof scene> | null>(null);
  const { seconds, illustration } = useMemo(() => playback(d), [d]);
  const [failed, fail] = useState<"" | "network" | "webgl">(""),
    [ready, open] = useState(false),
    [look, aim] = useState<Look>(() =>
      d.id === "rondo-3v1"
        ? { ...stand, angle: 12, tilt: 20, zoom: 1.36, badges: false }
        : stand,
    ),
    [full, expand] = useState(false),
    [speed, rate] = useState(1),
    [running, run] = useState(
      () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  /* The drawing loop reads these without waiting for React. */
  const time = useRef(0),
    dirty = useRef(true),
    held = useRef(false),
    now = useRef({ look, running, speed, seconds });
  now.current = { look, running: running && seconds > 0, speed, seconds };
  dirty.current = true;
  useEffect(() => {
    if (!cue) return;
    time.current = Math.min(seconds, cue.seconds);
    now.current.running = false;
    run(false);
    dirty.current = true;
  }, [cue, seconds]);
  useEffect(() => {
    const el = canvas.current!;
    let id = 0,
      last = performance.now(),
      seen = true,
      slow = 0,
      frames = 0,
      gone = false,
      stop = () => {};
    function start(make: typeof scene) {
      const engine = make(el, d);
      open(true);
      view.current = engine;
      const resize = new ResizeObserver(() => {
        engine.resize();
        dirty.current = true;
      });
      resize.observe(el);
      const sight = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
        dirty.current = true;
      });
      sight.observe(el);
      const lost = () => fail("webgl");
      el.addEventListener("webglcontextlost", lost);
      const loop = (at: number) => {
        id = requestAnimationFrame(loop);
        const dt = between(0, (at - last) / 1000, 0.1),
          { look, running, speed, seconds } = now.current;
        last = at;
        if (!seen || !el.clientHeight) return;
        if (running) {
          time.current += dt * speed;
          if (time.current > seconds + REST * speed) time.current = 0;
          /* Eighty slow frames in a row of real use: draw less. */
          slow += dt;
          if (++frames === 80) {
            if (slow / frames > 0.034) engine.lighten();
            slow = frames = 0;
          }
        } else if (!dirty.current) return;
        const progress = seconds ? Math.min(1, time.current / seconds) : 0;
        if (slider.current) slider.current.value = String(progress);
        dirty.current = engine.draw(progress, look, held.current ? dt * 3 : dt);
      };
      id = requestAnimationFrame(loop);
      stop = () => {
        cancelAnimationFrame(id);
        resize.disconnect();
        sight.disconnect();
        el.removeEventListener("webglcontextlost", lost);
        engine.dispose();
        view.current = null;
      };
    }
    import("./stage").then(
      ({ loadAthlete, scene }) =>
        /* Without the model the scene draws simple figures. */
        loadAthlete()
          .catch(() => {})
          .then(() => gone || start(scene))
          .catch(() => fail("webgl")),
      () => gone || fail("network"),
    );
    return () => {
      gone = true;
      stop();
    };
  }, [d]);
  /* Safari zooms the page on a wheel or pinch unless the listener may cancel. */
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!full && !e.ctrlKey) return;
      e.preventDefault();
      aim((l) => ({
        ...l,
        zoom: between(0.7, l.zoom * Math.exp(-e.deltaY / 400), 5),
      }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [full]);
  const resetView = (tall: boolean) =>
    aim((l) => ({
      ...stand,
      paths: l.paths,
      badges: l.badges,
      ...(tall ? { angle: 90, tilt: 58 } : {}),
    }));
  const enlarge = (on: boolean) => {
    expand(on);
    /* A long pitch fits an upright phone better from behind the goal. */
    resetView(on && innerHeight > innerWidth * 1.2);
  };
  useEffect(() => {
    if (!full) return;
    const leave = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      enlarge(false);
    };
    addEventListener("keydown", leave, true);
    return () => removeEventListener("keydown", leave, true);
  }, [full]);
  const touches = useRef(new Map<number, { x: number; y: number }>()),
    from = useRef({ x: 0, y: 0, moved: false });
  if (failed)
    return (
      <p role="alert">
        {t(
          failed === "network"
            ? "3D не загрузилось. Проверьте интернет и обновите страницу.|3D did not load. Check the connection and refresh the page."
            : "Браузер не открыл WebGL 2. Переключитесь на схему 2D.|WebGL 2 unavailable. Switch back to 2D.",
        )}
      </p>
    );
  const zoomBy = (k: number) =>
    aim((l) => ({ ...l, zoom: between(0.7, l.zoom * k, 5) }));
  const players = view.current?.players ?? [];
  const nextEyes = () => {
    const all = view.current?.players ?? players;
    if (!all.length) return;
    const eyes = all[(all.indexOf(look.eyes ?? "") + 1) % all.length];
    aim({ ...look, shot: undefined, follow: false, angle: 0, eyes });
  };
  const spot = (l: Partial<Look>) =>
    aim({
      ...look,
      zoom: 1,
      shot: undefined,
      follow: false,
      eyes: undefined,
      ...l,
    });
  const free = !look.shot && !look.follow && !look.eyes;
  const views: [string, boolean, () => void][] = [
    [
      "Трибуна|Stand",
      free && look.angle === 0 && look.tilt === 38,
      () => spot({ angle: 0, tilt: 38 }),
    ],
    [
      "За воротами|Behind goal",
      free && look.angle === 90,
      () => spot({ angle: 90, tilt: 24 }),
    ],
    [
      "Сверху|Overhead",
      free && look.tilt === 87,
      () => spot({ angle: 0, tilt: 87 }),
    ],
    [
      "За мячом|Follow ball",
      !!look.follow,
      () => spot({ follow: true, zoom: 2.3, tilt: 20, angle: -25 }),
    ],
    [
      "У поля|Pitchside",
      look.shot === "rail",
      () =>
        spot({
          shot: "rail",
          angle: -23,
          tilt: 14,
          badges: false,
          paths: false,
        }),
    ],
    [
      "Трансляция|Broadcast",
      look.shot === "broadcast",
      () =>
        spot({
          shot: "broadcast",
          angle: 8,
          tilt: 23,
          badges: false,
          paths: false,
        }),
    ],
    ["Глазами игрока|Player’s eyes", !!look.eyes, nextEyes],
  ];
  return (
    <section className={full ? "cinema full" : "cinema"}>
      <div className="stage3">
        <canvas
          ref={canvas}
          aria-label="3D"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (touches.current.size === 1)
              from.current = { x: e.clientX, y: e.clientY, moved: false };
            else from.current.moved = true;
            held.current = true;
          }}
          onPointerMove={(e) => {
            const was = touches.current.get(e.pointerId);
            if (!was) return;
            const all = [...touches.current.values()];
            const gap = () => {
              const [a, b] = [...touches.current.values()];
              return Math.hypot(a.x - b.x, a.y - b.y) || 1;
            };
            const before = all.length > 1 ? gap() : 0;
            touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (before) {
              zoomBy(gap() / before);
              return;
            }
            const { x, y } = from.current;
            if (Math.hypot(e.clientX - x, e.clientY - y) > 7)
              from.current.moved = true;
            if (!from.current.moved) return;
            const dx = e.clientX - was.x,
              dy = e.clientY - was.y;
            aim((l) => ({
              ...l,
              angle: l.angle - dx * (l.eyes ? 0.25 : 0.4),
              tilt: between(8, l.tilt + dy * 0.25, 87),
            }));
          }}
          onPointerUp={(e) => {
            const known = touches.current.delete(e.pointerId);
            held.current = touches.current.size > 0;
            if (!known || from.current.moved) return;
            const box = e.currentTarget.getBoundingClientRect();
            const who = view.current?.pick(
              e.clientX - box.left,
              e.clientY - box.top,
            );
            if (look.eyes) spot({ angle: 0, tilt: 38 });
            else if (who)
              aim({
                ...look,
                shot: undefined,
                follow: false,
                angle: 0,
                eyes: who,
              });
            else if (seconds) run(!running);
          }}
          onPointerCancel={(e) => {
            touches.current.delete(e.pointerId);
            held.current = false;
          }}
        />
        {!ready && (
          <p className="whose" role="status">
            {t("Загружаем 3D…|Loading 3D…")}
          </p>
        )}
        {look.eyes && (
          <p className="whose" role="status">
            {t(
              look.eyes.startsWith("blue")
                ? "Глазами синего|Through blue"
                : "Глазами красного|Through red",
            )}{" "}
            {view.current?.label(look.eyes)}
          </p>
        )}
        <div className="corner">
          <button
            type="button"
            aria-label={t(
              full
                ? "Свернуть 3D|Exit full screen"
                : "На весь экран|Full screen",
            )}
            onClick={() => enlarge(!full)}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
          {!look.eyes && (
            <>
              <button
                type="button"
                aria-label={t("Ближе|Zoom in")}
                onClick={() => zoomBy(1.35)}
              >
                <Plus />
              </button>
              <button
                type="button"
                aria-label={t("Дальше|Zoom out")}
                onClick={() => zoomBy(1 / 1.35)}
              >
                <Minus />
              </button>
            </>
          )}
        </div>
      </div>
      {seconds > 0 && (
        <div className="transport">
          <button
            type="button"
            aria-label={t(running ? "Пауза 3D|Pause 3D" : "Пуск|Play 3D")}
            onClick={() => run(!running)}
          >
            {running ? <Pause /> : <Play />}
          </button>
          <input
            ref={slider}
            type="range"
            min="0"
            max="1"
            step=".001"
            aria-label="3D time"
            defaultValue={0}
            onChange={(e) => {
              run(false);
              time.current = +e.target.value * seconds;
              dirty.current = true;
            }}
          />
          <select
            aria-label="Speed"
            value={speed}
            onChange={(e) => rate(+e.target.value)}
          >
            {[0.25, 0.5, 1, 1.5, 2].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
        </div>
      )}
      {d.frames.length > 1 && !lean && (
        <div className="views beats">
          <span>{t("Кадры|Frames")}</span>
          {d.frames.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={t("Кадр|Frame") + " " + (i + 1)}
              onClick={() => {
                run(false);
                time.current = (seconds * i) / (d.frames.length - 1);
                dirty.current = true;
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <div className="views">
        {views.map(([label, on, go]) => (
          <button type="button" key={label} aria-pressed={on} onClick={go}>
            {t(label)}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={look.paths}
          onClick={() => aim({ ...look, paths: !look.paths })}
        >
          {t("Стрелки|Arrows")}
        </button>
        <button
          type="button"
          aria-pressed={look.badges}
          onClick={() => aim({ ...look, badges: !look.badges })}
        >
          {t("Номера|Numbers")}
        </button>
      </div>
      {look.eyes && (
        <div className="views">
          <select
            aria-label="Camera"
            value={look.eyes}
            onChange={(e) => aim({ ...look, angle: 0, eyes: e.target.value })}
          >
            {players.map((key) => (
              <option key={key} value={key}>
                {t(key.startsWith("blue") ? "Синий|Blue" : "Красный|Red")} №
                {view.current?.label(key)}
              </option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={look.track !== false}
              onChange={(e) => aim({ ...look, track: e.target.checked })}
            />
            {t("Следить за мячом|Track ball")}
          </label>
        </div>
      )}
      {!lean && !full && (
        <>
          <Video {...{ d, t, speed }} camera={look} />{" "}
          <small>
            {t(
              !seconds
                ? "Статичная расстановка. Для движения добавьте кадр или стрелки.|Static layout. Add a frame or arrows to animate."
                : illustration
                  ? "Пример движения по стрелкам. Для точной последовательности задайте кадры.|Illustrative paths from arrows. Set frames for exact timing."
                  : "Движение по кадрам тренера.|Playback from coach keyframes.",
            )}{" "}
            {t(
              "Проведите пальцем, чтобы повернуть. Нажмите на игрока, чтобы увидеть поле его глазами.|Drag to rotate. Tap a player to see the pitch through their eyes.",
            )}
          </small>
        </>
      )}
    </section>
  );
}
