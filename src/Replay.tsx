import { Video } from "./Video";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Drill } from "./data";
import type { T } from "./Editor";
import { scene } from "./scene";
import { playback } from "./spatial";

export function Replay({ d, t }: { d: Drill; t: T }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<ReturnType<typeof scene> | null>(null);
  const [failed, fail] = useState(false),
    [angle, rotate] = useState(0),
    [tilt, elevate] = useState(45),
    [zoom, scale] = useState(1),
    [paths, toggle] = useState(true);
  const [progress, seek] = useState(0),
    [running, run] = useState(false),
    [speed, rate] = useState(1);
  const { seconds, illustration } = useMemo(() => playback(d), [d]);
  const [follow, track] = useState(true);
  const [eye, watch] = useState("");
  const players = d.frames[0].filter(
    (p) =>
      (p.type === "blue" || p.type === "red") &&
      d.frames.every((f) => f.some((q) => q.id === p.id && q.type === p.type)),
  );
  const active = players.some((p) => p.id === eye) ? eye : "";
  const start = useRef([0, 0, 0, 0]);
  useEffect(() => {
    const el = canvas.current!;
    try {
      const engine = scene(el, d);
      view.current = engine;
      const resize = new ResizeObserver(() => {
        engine.resize();
        refresh.current();
      });
      resize.observe(el);
      const lost = () => fail(true);
      el.addEventListener("webglcontextlost", lost);
      return () => {
        resize.disconnect();
        el.removeEventListener("webglcontextlost", lost);
        engine.dispose();
        view.current = null;
      };
    } catch {
      fail(true);
    }
  }, [d]);
  const refresh = useRef(() => {});
  refresh.current = () =>
    view.current?.draw(progress, angle, tilt, zoom, paths, active, follow);
  useEffect(() => {
    refresh.current();
  }, [progress, angle, tilt, zoom, paths, active, follow, d]);
  useEffect(() => {
    if (!running || !seconds || failed) return;
    let id = 0,
      last = performance.now(),
      p = progress;
    function next(now: number) {
      p = Math.min(1, p + (Math.max(0, now - last) * speed) / (seconds * 1000));
      last = now;
      seek(p);
      if (p === 1) run(false);
      else id = requestAnimationFrame(next);
    }
    id = requestAnimationFrame(next);
    return () => cancelAnimationFrame(id);
  }, [running, seconds, speed, failed]);
  if (failed)
    return (
      <p role="alert">
        {t(
          "Браузер не открыл WebGL 2. Переключитесь на схему 2D.|WebGL 2 unavailable. Switch back to 2D.",
        )}
      </p>
    );
  return (
    <section className="cinema">
      <label>
        {t("Камера|Camera")}
        <select
          aria-label="Camera"
          value={active}
          onChange={(e) => {
            watch(e.target.value);
            rotate(0);
            elevate(45);
            scale(1);
          }}
        >
          <option value="">{t("Общий вид|Overview")}</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {t(p.type === "blue" ? "Синий|Blue" : "Красный|Red")} №
              {d.frames[0].filter((q) => q.type === p.type).indexOf(p) + 1}
            </option>
          ))}
        </select>
      </label>
      {active && (
        <small>
          {t(
            "Вид от первого лица. Ведите по полю, чтобы осмотреться.|Player view. Drag to look around.",
          )}
        </small>
      )}
      {active &&
        d.frames.some(
          (f) => f.filter((p) => p.type === "ball").length === 1,
        ) && (
          <label>
            <input
              type="checkbox"
              checked={follow}
              onChange={(e) => track(e.target.checked)}
            />
            {t("Следить за мячом|Track ball")}
          </label>
        )}
      <canvas
        ref={canvas}
        aria-label="3D"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = [e.clientX, e.clientY, angle, tilt];
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const [x, y, a, b] = start.current;
          rotate(a + (e.clientX - x) * 0.45);
          elevate(Math.max(9, Math.min(87, b + (e.clientY - y) * 0.25)));
        }}
      />
      <div className="tools">
        {[
          [0, 45],
          [90, 23],
          [0, 85],
        ].map(([a, b], i) => (
          <button
            type="button"
            key={i}
            onClick={() => {
              watch("");
              rotate(a);
              elevate(b);
              scale(1);
            }}
          >
            {t(
              ["Трибуна|Stand", "За воротами|Behind goal", "Сверху|Overhead"][
                i
              ],
            )}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={paths}
          onClick={() => toggle(!paths)}
        >
          {t("Стрелки|Arrows")} {paths ? "✓" : ""}
        </button>
        <label>
          {t("Масштаб|Zoom")}
          <input
            type="range"
            min=".65"
            max="3"
            step=".05"
            value={zoom}
            onChange={(e) => scale(+e.target.value)}
          />
        </label>
      </div>
      {seconds > 0 && (
        <div className="transport">
          <button
            type="button"
            onClick={() => {
              if (progress >= 1) seek(0);
              run(!running);
            }}
          >
            {t(
              running
                ? "Пауза|Pause"
                : progress === 1
                  ? "Повтор|Replay"
                  : "Пуск|Play 3D",
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step=".001"
            aria-label="3D time"
            value={progress}
            onChange={(e) => {
              run(false);
              seek(+e.target.value);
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
      {d.frames.length > 1 && (
        <div className="tools">
          {d.frames.map((_, i) => (
            <button
              type="button"
              key={i}
              aria-label={t("Кадр|Frame") + " " + (i + 1)}
              className={
                Math.round(progress * (d.frames.length - 1)) === i
                  ? "active"
                  : ""
              }
              onClick={() => {
                run(false);
                seek(i / (d.frames.length - 1));
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <Video
        {...{ d, t, speed }}
        camera={{ angle, tilt, zoom, paths, eye: active, follow }}
      />{" "}
      <small>
        {t(
          !seconds
            ? "Статичная расстановка. Для движения добавьте кадр или стрелки.|Static layout. Add a frame or arrows to animate."
            : illustration
              ? "Пример движения по стрелкам. Для точной последовательности задайте кадры.|Illustrative paths from arrows. Set frames for exact timing."
              : "Движение по кадрам тренера.|Playback from coach keyframes.",
        )}{" "}
        {t("Поверните поле пальцем.|Drag to rotate.")}
      </small>
    </section>
  );
}
