import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { Field } from "./Field";
import { playback } from "./spatial";
import type { Drill } from "./data";
import type { T } from "./Editor";

const W = 640,
  PITCH = W / 2,
  H = PITCH + 36,
  /* GIF counts in hundredths of a second; most viewers slow down below 2. */
  STEP = 80,
  LONGEST = 60;

/** The 2D animation as a looping GIF that plays right inside a messenger. */
export function Gif({ d, t }: { d: Drill; t: T }) {
  const [progress, set] = useState(-1),
    [error, warn] = useState("");
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), [d]);
  async function save() {
    if (stop.current) return;
    const play = playback(d);
    if (play.seconds > LONGEST)
      return warn(
        t(
          "GIF подходит для анимации до 60 секунд. Для длинной скачайте MP4.|GIF suits animations up to 60 seconds. Use MP4 for longer ones.",
        ),
      );
    const job = new AbortController();
    stop.current = job;
    warn("");
    set(0);
    const box = document.createElement("div"),
      root = createRoot(box),
      canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const paint = async (u: number) => {
        flushSync(() => root.render(<Field d={d} frame={play.at(u)} />));
        const svg = box.querySelector("svg")!;
        svg.setAttribute("width", String(W));
        svg.setAttribute("height", String(PITCH));
        const image = new Image();
        image.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await image.decode();
        ctx.fillStyle = "#0b1d14";
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(image, 0, 0, W, PITCH);
        ctx.font = "bold 13px sans-serif";
        ctx.fillStyle = "#ffe01b";
        ctx.textAlign = "right";
        ctx.fillText("TOUCHLINE", W - 14, H - 13);
        ctx.font = "bold 16px sans-serif";
        ctx.fillStyle = "white";
        ctx.textAlign = "left";
        ctx.fillText(t(d.name), 14, H - 12, W - 130);
        return ctx.getImageData(0, 0, W, H).data;
      };
      /* One palette for the whole clip keeps the pitch from flickering. Every
         keyframe counts, because a piece may appear late. */
      const every = d.frames.map((_, i) => i / (d.frames.length - 1)),
        looks: Uint8ClampedArray[] = [];
      for (const u of every.slice(0, 12)) looks.push(await paint(u));
      const all = new Uint8ClampedArray(looks.length * W * H * 4);
      looks.forEach((x, i) => all.set(x, i * x.length));
      const palette = quantize(all, 255),
        clear = palette.length;
      palette.push([0, 0, 0]);
      const gif = GIFEncoder(),
        count = Math.max(2, Math.round((play.seconds * 1000) / STEP) + 1);
      let last: Uint8Array | undefined;
      for (let i = 0; i < count; i++) {
        job.signal.throwIfAborted();
        const now = applyPalette(
          await paint(i / (count - 1)),
          palette.slice(0, clear),
        );
        /* Only what moved is stored, the rest shows through. */
        const change = last
          ? now.map((v, k) => (v === last![k] ? clear : v))
          : now;
        gif.writeFrame(change, W, H, {
          ...(last ? {} : { palette, repeat: 0 }),
          transparent: !!last,
          transparentIndex: clear,
          dispose: 1,
          delay: i === 0 ? 500 : i === count - 1 ? 1200 : STEP,
        });
        last = now;
        if (i % 4 === 0) {
          set(Math.floor((100 * i) / count));
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      gif.finish();
      const url = URL.createObjectURL(
        new Blob([gif.bytes()], { type: "image/gif" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "Touchline.gif";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      if (!job.signal.aborted)
        warn(
          t(
            "Не удалось сохранить GIF. Повторите.|Could not save the GIF. Try again.",
          ),
        );
    } finally {
      root.unmount();
      stop.current = null;
      set(-1);
    }
  }
  return (
    <>
      {progress < 0 ? (
        <button type="button" onClick={save}>
          {t("Скачать GIF|Download GIF")}
        </button>
      ) : (
        <button type="button" onClick={() => stop.current?.abort()}>
          GIF {progress}% · {t("Отменить|Cancel")}
        </button>
      )}
      {error && <span role="alert">{error}</span>}
    </>
  );
}
