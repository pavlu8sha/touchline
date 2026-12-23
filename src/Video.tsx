import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { Output } from "mediabunny";
import { Field } from "./Field";
import { Gif } from "./Gif";
import type { Look, scene } from "./scene";
import { playback } from "./spatial";
import type { Drill } from "./data";
import type { T } from "./Editor";
export function Video({
  d,
  t,
  camera,
  speed = 1,
}: {
  d: Drill;
  t: T;
  camera?: Look;
  speed?: number;
}) {
  const [portrait, format] = useState(true),
    [progress, set] = useState(-1),
    [error, warn] = useState("");
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), [d]);
  const play = playback(d);
  if (!play.seconds) return null;
  async function save() {
    if (stop.current) return;
    const job = new AbortController();
    stop.current = job;
    warn("");
    set(0);
    const fps = 30,
      seconds = play.seconds / speed;
    const canvas = document.createElement("canvas"),
      w = (canvas.width = portrait ? 720 : 1280),
      h = (canvas.height = portrait ? 1280 : 720);
    const layer = document.createElement("canvas");
    layer.width = w;
    layer.height = portrait ? 720 : h;
    const container = document.createElement("div");
    const root = createRoot(container);
    let engine: ReturnType<typeof scene> | undefined,
      output: Output | undefined;
    try {
      const ctx = canvas.getContext("2d")!;
      if (seconds > 180) throw new RangeError();
      const bitrate = 4500000;
      const {
        Output,
        BufferTarget,
        Mp4OutputFormat,
        CanvasSource,
        canEncodeVideo,
      } = await import("mediabunny");
      if (
        !window.VideoEncoder ||
        !(await canEncodeVideo("avc", { width: w, height: h, bitrate }))
      )
        throw Error("codec");
      const target = new BufferTarget();
      output = new Output({
        format: new Mp4OutputFormat({ fastStart: "in-memory" }),
        target,
      });
      const source = new CanvasSource(canvas, { codec: "avc", bitrate });
      output.addVideoTrack(source, { frameRate: fps });
      if (camera) {
        const stage = await import("./stage");
        await stage.loadAthlete().catch(() => {});
        engine = stage.scene(layer, d, true);
      }
      await output.start();
      const count = Math.ceil((seconds + 1) * fps);
      for (let i = 0; i < count; i++) {
        job.signal.throwIfAborted();
        const u = Math.min(1, Math.max(0, (i / fps - 0.4) / seconds));
        ctx.fillStyle = "#0b1d14";
        ctx.fillRect(0, 0, w, h);
        if (camera && engine) {
          engine.draw(u, camera);
          ctx.drawImage(layer, 0, (h - layer.height) / 2);
        } else {
          flushSync(() => root.render(<Field d={d} frame={play.at(u)} />));
          const svg = container.querySelector("svg")!;
          svg.setAttribute("width", String(w));
          svg.setAttribute("height", String(w / 2));
          const image = new Image();
          image.src =
            "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(new XMLSerializer().serializeToString(svg));
          await image.decode();
          ctx.fillStyle = "#2b8747";
          ctx.fillRect(0, (h - w / 2) / 2, w, w / 2);
          ctx.drawImage(image, 0, (h - w / 2) / 2, w, w / 2);
        }
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe01b";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(
          "TOUCHLINE   /   " + (camera ? "3D" : "2D"),
          w / 2,
          portrait ? 172 : 29,
        );
        ctx.fillStyle = "white";
        ctx.font = "bold " + (portrait ? 36 : 22) + "px sans-serif";
        ctx.fillText(t(d.name), w / 2, portrait ? 238 : h - 14, w - 86);
        if (portrait) {
          ctx.font = "28px sans-serif";
          ctx.fillText(t(d.cue || d.goal), w / 2, 1045, w - 84);
        }
        ctx.fillStyle = "#ffe01b";
        ctx.fillRect(0, h - 5, w * u, 5);
        await source.add(i / fps, 1 / fps);
        if (i % 5 === 0) {
          set(Math.floor((100 * i) / count));
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      await output.finalize();
      job.signal.throwIfAborted();
      const url = URL.createObjectURL(
        new Blob([target.buffer!], { type: "video/mp4" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download =
        "Touchline-" + (camera ? "3D" : "2D") + "-" + w + "x" + h + ".mp4";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      if (!job.signal.aborted)
        warn(
          t(
            e instanceof RangeError
              ? "Выберите скорость для ролика до 180 секунд.|Choose a speed for a clip up to 180 seconds."
              : e instanceof Error && e.message === "codec"
                ? "Нужен браузер с записью H.264 на HTTPS или localhost.|Use a browser with H.264 encoding on HTTPS or localhost."
                : "Не удалось сохранить видео. Повторите экспорт.|Export failed. Retry.",
          ),
        );
      if (output?.state === "started") await output.cancel().catch(() => {});
    } finally {
      root.unmount();
      engine?.dispose();
      stop.current = null;
      set(-1);
    }
  }
  return (
    <div className="tools videoExport">
      <select
        disabled={progress >= 0}
        value={portrait ? "9" : "16"}
        onChange={(e) => format(e.target.value === "9")}
        aria-label="Video format"
      >
        <option value="9">Reels · 9:16</option>
        <option value="16">Telegram · 16:9</option>
      </select>
      {progress < 0 ? (
        <button type="button" onClick={save}>
          {t("Скачать MP4|Download MP4")} · {camera ? "3D" : "2D"}
        </button>
      ) : (
        <button type="button" onClick={() => stop.current?.abort()}>
          {progress}% · {t("Отменить|Cancel")}
        </button>
      )}
      {error && <span role="alert">{error}</span>}
      {!camera && <Gif d={d} t={t} />}
    </div>
  );
}
