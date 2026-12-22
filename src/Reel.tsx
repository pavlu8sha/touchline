import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Film } from "lucide-react";
import type { Input, Output } from "mediabunny";
import type { T } from "./Editor";
import { distance, fit, ready } from "./calibration";
import { clock, sorted, type Mark } from "./review";
import { Drawing } from "./Sketch";
import { width as unit } from "./sketch";
import { paintTracks } from "./Tracking";
import type { Track } from "./track";
import { captioned, kindName, length, segments } from "./tally";

const W = 1280,
  H = 720,
  fps = 25,
  hold = 4,
  longest = 300;

/** Selected episodes of a local file as one silent MP4, made on this device. */
export function Reel({
  file,
  marks,
  tracks = [],
  name,
  t,
}: {
  file?: File;
  marks: Mark[];
  tracks?: Track[];
  name: string;
  t: T;
}) {
  const [progress, set] = useState(-1),
    [error, warn] = useState(""),
    stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), [file]);
  async function save() {
    if (!file || stop.current) return;
    const job = new AbortController();
    stop.current = job;
    warn("");
    set(0);
    let input: Input | undefined;
    const box = document.createElement("div"),
      root = createRoot(box);
    let output: Output | undefined;
    try {
      const {
        ALL_FORMATS,
        BlobSource,
        BufferTarget,
        CanvasSink,
        CanvasSource,
        Input,
        Mp4OutputFormat,
        Output,
        canEncodeVideo,
      } = await import("mediabunny");
      input = new Input({
        source: new BlobSource(file),
        formats: ALL_FORMATS,
      });
      const track = await input.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) throw Error("decode");
      const bitrate = 4500000;
      if (
        !window.VideoEncoder ||
        !(await canEncodeVideo("avc", { width: W, height: H, bitrate }))
      )
        throw Error("codec");
      const duration = await track.computeDuration(),
        parts = segments(marks, duration),
        total = length(marks, duration, hold);
      if (!parts.length) throw Error("empty");
      if (total > longest) throw new RangeError();
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const c = canvas.getContext("2d")!,
        target = new BufferTarget();
      output = new Output({
        format: new Mp4OutputFormat({ fastStart: "in-memory" }),
        target,
      });
      const source = new CanvasSource(canvas, { codec: "avc", bitrate });
      output.addVideoTrack(source, { frameRate: fps });
      await output.start();

      const high = Math.round(
        (unit * (await track.getDisplayHeight())) /
          (await track.getDisplayWidth()),
      );
      const sheet = async (m: Mark) => {
        const f = m.pitch ? fit(m.pitch) : "few";
        flushSync(() =>
          root.render(
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 ${unit} ${high}`}
              width={W}
              height={H}
            >
              <Drawing
                shapes={m.draw!}
                height={high}
                mask="reel"
                metres={
                  ready(f) && f.error <= 3
                    ? (a, b) => {
                        const d = distance(f, a, b);
                        return d === undefined
                          ? ""
                          : d.toFixed(0) + " " + t("м|m");
                      }
                    : undefined
                }
              />
            </svg>,
          ),
        );
        const image = new Image();
        image.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(
            new XMLSerializer().serializeToString(box.querySelector("svg")!),
          );
        await image.decode();
        return image;
      };
      let written = 0;
      const all = Math.ceil(total * fps);
      const push = async () => {
        job.signal.throwIfAborted();
        await source.add(written / fps, 1 / fps);
        written++;
        if (written % 5) return;
        set(Math.min(99, Math.floor((100 * written) / all)));
        await new Promise((r) => setTimeout(r, 0));
      };
      const caption = (at: number) => {
        const m = captioned(marks, at);
        if (!m) return;
        c.fillStyle = "#071510b3";
        c.fillRect(0, H - 52, W, 52);
        c.font = "bold 24px sans-serif";
        c.textBaseline = "middle";
        c.fillStyle = "#c2f857";
        const head = clock(m.at) + "  " + kindName(m, t);
        c.fillText(head, 24, H - 25, 400);
        if (!m.note.trim()) return;
        const x = 24 + Math.min(400, c.measureText(head).width) + 22;
        c.fillStyle = "white";
        c.fillText(m.note.trim(), x, H - 25, W - x - 24);
      };
      const stops = sorted(marks).filter((m) => m.draw?.length);
      const sink = new CanvasSink(track, {
        width: W,
        height: H,
        fit: "contain",
        poolSize: 2,
      });
      for (const part of parts) {
        const count = Math.max(1, Math.round((part.to - part.from) * fps)),
          times = Array.from({ length: count }, (_, i) => part.from + i / fps),
          due = stops.filter((m) => m.at >= part.from && m.at < part.to);
        let i = 0;
        c.fillStyle = "black";
        c.fillRect(0, 0, W, H);
        for await (const frame of sink.canvasesAtTimestamps(times)) {
          const at = times[i++];
          if (frame) c.drawImage(frame.canvas, 0, 0);
          while (due.length && due[0].at <= at + 0.5 / fps) {
            const m = due.shift()!,
              image = await sheet(m);
            if (frame) c.drawImage(frame.canvas, 0, 0);
            c.drawImage(image, 0, 0);
            caption(m.at);
            for (let n = 0; n < hold * fps; n++) await push();
          }
          if (frame) c.drawImage(frame.canvas, 0, 0);
          paintTracks(c, tracks, at, high);
          caption(at);
          await push();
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
        (name.replace(/[^\p{L}\p{N}]+/gu, "-") || "episodes") + ".mp4";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      const why = e instanceof RangeError ? "long" : (e as Error)?.message;
      if (!job.signal.aborted)
        warn(
          t(
            why === "long"
              ? "Получится длиннее 5 минут. Выберите один тип меток или игрока.|This would be over 5 minutes. Choose one mark type or player."
              : why === "codec"
                ? "Нужен браузер с записью H.264 на HTTPS или localhost.|Use a browser with H.264 encoding on HTTPS or localhost."
                : why === "decode"
                  ? "Браузер не может прочитать это видео для нарезки. Подойдёт MP4 с H.264.|The browser cannot read this video for cutting. MP4 with H.264 works."
                  : why === "empty"
                    ? "Метки стоят позже конца видео.|The marks are after the end of the video."
                    : "Не удалось собрать нарезку. Повторите.|Could not make the cut. Try again.",
          ),
        );
      if (output?.state === "started") await output.cancel().catch(() => {});
    } finally {
      root.unmount();
      input?.dispose();
      stop.current = null;
      set(-1);
    }
  }
  return (
    <>
      {progress < 0 ? (
        <button type="button" disabled={!file || !marks.length} onClick={save}>
          <Film />
          {t("Нарезка MP4|Cut to MP4")}
        </button>
      ) : (
        <button type="button" onClick={() => stop.current?.abort()}>
          {progress}% · {t("Отменить|Cancel")}
        </button>
      )}
      {error && (
        <small className="warn" role="alert">
          {error}
        </small>
      )}
    </>
  );
}
