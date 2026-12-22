import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Circle,
  Download,
  LayoutGrid,
  Lightbulb,
  Move,
  MoveUpRight,
  Pentagon,
  Trash2,
  Type,
  Undo2,
  Waypoints,
} from "lucide-react";
import type { T } from "./Editor";
import { uid } from "./data";
import {
  arrow,
  colors,
  maxPoints,
  point,
  radius,
  shift,
  width,
  type Kind,
  type Point,
  type Shape,
} from "./sketch";

const tools: [Kind | "move", string, typeof Circle][] = [
  ["ring", "Игрок|Player", Circle],
  ["spot", "Прожектор|Spotlight", Lightbulb],
  ["pass", "Передача|Pass", ArrowUpRight],
  ["run", "Рывок|Run", MoveUpRight],
  ["link", "Связка|Link", Waypoints],
  ["zone", "Зона|Zone", Pentagon],
  ["text", "Текст|Text", Type],
  ["move", "Сдвинуть|Move", Move],
];
const colorNames = [
  "Салатовый|Lime",
  "Белый|White",
  "Красный|Red",
  "Голубой|Blue",
];
export type Media = HTMLVideoElement | HTMLImageElement;
const sizeOf = (m: Media) =>
  m instanceof HTMLVideoElement
    ? [m.videoWidth, m.videoHeight]
    : [m.naturalWidth, m.naturalHeight];

function Figure({
  s,
  height,
  metres,
}: {
  s: Shape;
  height: number;
  metres?: (a: Point, b: Point) => string;
}) {
  const color = colors[s.color],
    pts = s.points.map(([x, y]) => [x * width, y * height]),
    [x, y] = pts[0],
    path = pts.map((p) => p.join(" ")).join("L");
  if (s.kind === "ring" || s.kind === "spot") {
    const r = radius(s, height);
    return (
      <>
        {s.kind === "spot" && (
          <path
            d={`M${x - r * 0.35} 0H${x + r * 0.35}L${x + r} ${y}A${r} ${r * 0.4} 0 0 1 ${x - r} ${y}Z`}
            fill={color}
            opacity=".2"
          />
        )}
        <ellipse
          cx={x}
          cy={y}
          rx={r}
          ry={r * 0.4}
          fill={color}
          fillOpacity=".22"
          stroke="#0009"
          strokeWidth="9"
        />
        <ellipse
          cx={x}
          cy={y}
          rx={r}
          ry={r * 0.4}
          fill="none"
          stroke={color}
          strokeWidth="5"
        />
      </>
    );
  }
  if (s.kind === "pass" || s.kind === "run") {
    if (!s.points[1]) return null;
    const a = arrow(s.points[0], s.points[1], height);
    return (
      <>
        <path d={a.line + a.head} fill="none" stroke="#0009" strokeWidth="10" />
        <path
          d={a.line}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={s.kind === "run" ? "16 10" : undefined}
        />
        <path d={a.head} fill={color} />
      </>
    );
  }
  if (s.kind === "zone")
    return (
      <path
        d={`M${path}Z`}
        fill={color}
        fillOpacity=".28"
        stroke={color}
        strokeWidth="4"
        strokeLinejoin="round"
      />
    );
  if (s.kind === "link")
    return (
      <>
        <path d={`M${path}`} fill="none" stroke="#0009" strokeWidth="9" />
        <path d={`M${path}`} fill="none" stroke={color} strokeWidth="5" />
        {pts.map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r="10"
            fill={color}
            stroke="#0009"
            strokeWidth="2"
          />
        ))}
        {metres &&
          s.points.slice(1).map((b, i) => {
            const a = s.points[i];
            return (
              <Label
                key={i}
                x={((a[0] + b[0]) / 2) * width}
                y={((a[1] + b[1]) / 2) * height}
                size={26}
                color="#ffffff"
                text={metres(a, b)}
              />
            );
          })}
      </>
    );
  return <Label x={x} y={y} size={34} color={color} text={s.text ?? ""} />;
}
function Label({
  x,
  y,
  size,
  color,
  text,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  text: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="middle"
      fontFamily="Manrope Variable, Arial, sans-serif"
      fontSize={size}
      fontWeight="800"
      fill={color}
      stroke="#000c"
      strokeWidth="7"
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {text}
    </text>
  );
}

/** All shapes of a frame; the same picture on screen, in PNG and in MP4. */
export function Drawing({
  shapes,
  height,
  mask,
  metres,
  chosen,
}: {
  shapes: Shape[];
  height: number;
  mask: string;
  metres?: (a: Point, b: Point) => string;
  chosen?: string;
}) {
  const spots = shapes.filter((s) => s.kind === "spot");
  return (
    <>
      {!!spots.length && (
        <>
          <mask id={mask}>
            <rect width={width} height={height} fill="white" />
            {spots.map((s) => {
              const r = radius(s, height);
              return (
                <ellipse
                  key={s.id}
                  cx={s.points[0][0] * width}
                  cy={s.points[0][1] * height - r * 0.7}
                  rx={r * 1.1}
                  ry={r * 1.4}
                  fill="black"
                />
              );
            })}
          </mask>
          <rect
            width={width}
            height={height}
            fill="#000"
            opacity=".5"
            mask={`url(#${mask})`}
            pointerEvents="none"
          />
        </>
      )}
      {shapes.map((s) => (
        <g key={s.id} data-shape={s.id} opacity={s.id === chosen ? 0.75 : 1}>
          <Figure s={s} height={height} metres={metres} />
        </g>
      ))}
    </>
  );
}

/** Frame and drawing in one PNG, at the frame's own size. */
async function picture(media: Media, svg: SVGSVGElement) {
  if (media instanceof HTMLVideoElement && media.seeking)
    await new Promise((done) =>
      media.addEventListener("seeked", done, { once: true }),
    );
  const [w, h] = sizeOf(media);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.querySelectorAll(".aid").forEach((n) => n.remove());
  copy.setAttribute("width", String(w));
  copy.setAttribute("height", String(h));
  const image = new Image();
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.drawImage(media, 0, 0, w, h);
  c.drawImage(image, 0, 0, w, h);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error("png"))), "image/png"),
  );
}

/** Drawing over a frame. Without `change` it only shows the shapes. */
export function useSketch({
  id,
  shapes,
  change,
  close,
  media,
  name,
  metres,
  aim,
  match,
  t,
}: {
  id: string;
  shapes: Shape[];
  change?: (next: Shape[]) => void;
  close: () => void;
  media?: Media;
  name: string;
  /* Real distance along a link, once the pitch is matched. */
  metres?: (a: Point, b: Point) => string;
  /* Taps go to pitch matching instead of drawing. */
  aim?: {
    pins: { at: Point; label: string; now: boolean }[];
    tap: (at: Point) => void;
  };
  match?: () => void;
  t: T;
}) {
  const svg = useRef<SVGSVGElement>(null),
    box = useRef<HTMLInputElement>(null),
    drag = useRef<{ from: Point; shape?: Shape } | null>(null),
    mask = useId().replace(/:/g, ""),
    [tool, pick] = useState<Kind | "move">("ring"),
    [color, paint] = useState(0),
    [text, write] = useState(""),
    [draft, setDraft] = useState<Shape>(),
    [chosen, choose] = useState(""),
    [past, setPast] = useState<Shape[][]>([]),
    [error, warn] = useState("");
  function reset() {
    drag.current = null;
    setDraft(undefined);
    choose("");
    warn("");
  }
  useEffect(() => {
    reset();
    setPast([]);
  }, [id]);
  const editing = !!change,
    path = tool === "link" || tool === "zone",
    [w, h] = media ? sizeOf(media) : [16, 9],
    height = Math.round((width * (h || 9)) / (w || 16));

  function save(next: Shape[]) {
    setPast((p) => [...p.slice(-29), shapes]);
    change?.(next);
  }
  function finish() {
    if (draft && draft.points.length >= (draft.kind === "zone" ? 3 : 2))
      save([...shapes, draft]);
    setDraft(undefined);
  }
  function select(next: Kind | "move") {
    if (path) finish();
    reset();
    pick(next);
  }
  function undo() {
    if (path && draft) {
      const points = draft.points.slice(0, -1);
      return setDraft(points.length ? { ...draft, points } : undefined);
    }
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    choose("");
    change?.(last);
  }
  function where(e: React.PointerEvent): Point {
    const m = svg.current!.getScreenCTM()!.inverse(),
      p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return point(p.x / width, p.y / height);
  }
  const far = (a: Point, b: Point) =>
    Math.hypot((a[0] - b[0]) * width, (a[1] - b[1]) * height);

  function down(e: React.PointerEvent<SVGSVGElement>) {
    if (!change || e.button || !e.isPrimary) return;
    e.preventDefault();
    const at = where(e);
    warn("");
    if (aim) return aim.tap(at);
    if (tool === "move") {
      const hit = (e.target as Element).closest("[data-shape]");
      const s = shapes.find((x) => x.id === hit?.getAttribute("data-shape"));
      choose(s?.id ?? "");
      if (!s) return;
      drag.current = { from: at, shape: s };
    } else if (shapes.length >= 60) {
      return warn(t("На кадре уже 60 фигур|This frame already has 60 shapes"));
    } else if (path) {
      if (!draft)
        return setDraft({ id: uid(), kind: tool, color, points: [at] });
      if (
        tool === "zone" &&
        draft.points.length > 2 &&
        far(draft.points[0], at) < 26
      )
        return finish();
      if (draft.points.length < maxPoints)
        setDraft({ ...draft, points: [...draft.points, at] });
      return;
    } else if (tool === "text") {
      if (!text.trim()) {
        warn(
          t(
            "Сначала напишите текст, затем коснитесь кадра|Type the text first, then tap the frame",
          ),
        );
        return box.current?.focus();
      }
      return save([
        ...shapes,
        { id: uid(), kind: tool, color, points: [at], text: text.trim() },
      ]);
    } else {
      drag.current = { from: at };
      setDraft({ id: uid(), kind: tool, color, points: [at] });
    }
    svg.current!.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const at = where(e);
    if (d.shape) setDraft(shift(d.shape, at[0] - d.from[0], at[1] - d.from[1]));
    else if (draft) setDraft({ ...draft, points: [d.from, at] });
  }
  function up(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDraft(undefined);
    /* The release point, since the last move may not be rendered yet. */
    const a = d.from,
      b = where(e),
      dragged = far(a, b) > 14;
    if (d.shape) {
      const next = shift(d.shape, b[0] - a[0], b[1] - a[1]);
      if (dragged || draft)
        save(shapes.map((s) => (s.id === next.id ? next : s)));
      return;
    }
    if (!draft) return;
    if (draft.kind === "pass" || draft.kind === "run") {
      if (dragged) save([...shapes, { ...draft, points: [a, b] }]);
      else
        warn(
          t(
            "Проведите от начала стрелки к концу|Drag from the start of the arrow to its end",
          ),
        );
    } else save([...shapes, { ...draft, points: dragged ? [a, b] : [a] }]);
  }
  useEffect(() => {
    if (!editing || aim) return;
    const key = (e: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(
        (e.target as HTMLElement).tagName,
      );
      if (e.key === "Escape") reset();
      else if (typing) return;
      else if (e.key === "Enter" && draft && path) {
        e.preventDefault();
        finish();
      } else if (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && chosen) {
        e.preventDefault();
        remove();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function remove() {
    save(shapes.filter((s) => s.id !== chosen));
    choose("");
  }
  async function download() {
    if (!media || !svg.current) return;
    try {
      const url = URL.createObjectURL(await picture(media, svg.current));
      const a = document.createElement("a");
      a.href = url;
      a.download = (name.replace(/[^\p{L}\p{N}]+/gu, "-") || "frame") + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      warn(
        t(
          "Не удалось сохранить кадр. Дождитесь загрузки видео и повторите.|Could not save the frame. Wait for the video to load and try again.",
        ),
      );
    }
  }

  const visible = draft
      ? [...shapes.filter((s) => s.id !== draft.id), draft]
      : shapes,
    hint =
      tool === "move"
        ? "Нажмите на фигуру и перетащите её|Press a shape and drag it"
        : tool === "text"
          ? "Напишите текст и коснитесь кадра|Type the text and tap the frame"
          : tool === "zone"
            ? "Касаниями обведите зону, затем «Завершить»|Tap around the zone, then Finish"
            : tool === "link"
              ? "Коснитесь игроков по очереди, затем «Завершить»|Tap players one by one, then Finish"
              : tool === "pass" || tool === "run"
                ? "Проведите от начала к концу|Drag from start to end"
                : "Коснитесь ног игрока. Протяните, чтобы сделать крупнее.|Tap at the player's feet. Drag to make it larger.";

  const layer = (
    <svg
      ref={svg}
      className={"sketch" + (editing ? " editing" : "")}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={t("Рисунок на кадре|Drawing on the frame")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        drag.current = null;
        if (!path) setDraft(undefined);
      }}
    >
      {/* Wide grips lie under the figures, so an exact hit always wins. */}
      {tool === "move" &&
        editing &&
        visible.map((s) => (
          <path
            key={s.id}
            data-shape={s.id}
            className="aid"
            d={
              "M" +
              s.points.map(([x, y]) => x * width + " " + y * height).join("L") +
              (s.points.length === 1 ? "h.1" : "")
            }
            fill="none"
            stroke="transparent"
            strokeWidth="44"
            strokeLinecap="round"
            pointerEvents="stroke"
          />
        ))}
      <Drawing
        shapes={visible}
        height={height}
        mask={mask}
        metres={metres}
        chosen={chosen}
      />
      {aim?.pins.map((q) => (
        <g
          key={q.label}
          className="aid"
          transform={`translate(${q.at[0] * width} ${q.at[1] * height})`}
        >
          <circle
            r="17"
            fill={q.now ? "#c2f857" : "white"}
            fillOpacity=".9"
            stroke="#102922"
            strokeWidth="3"
          />
          <circle r="2" fill="#102922" />
          <text
            y="-24"
            textAnchor="middle"
            fontSize="26"
            fontWeight="800"
            fill="white"
            stroke="#000c"
            strokeWidth="6"
            paintOrder="stroke"
          >
            {q.label}
          </text>
        </g>
      ))}
      {path &&
        draft?.points.map(([x, y], i) => (
          <circle
            key={i}
            className="aid"
            cx={x * width}
            cy={y * height}
            r="9"
            fill="white"
            stroke="#102922"
            strokeWidth="3"
          />
        ))}
    </svg>
  );
  const bar = editing && !aim && (
    <div className="sketchBar">
      <div className="tools">
        {tools.map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            className={tool === k ? "chip selected" : "chip"}
            aria-pressed={tool === k}
            onClick={() => select(k)}
          >
            <Icon />
            {t(label)}
          </button>
        ))}
      </div>
      <div className="tools">
        {colors.map((c, i) => (
          <button
            key={c}
            type="button"
            className="swatch"
            style={{ background: c }}
            aria-label={t(colorNames[i])}
            aria-pressed={color === i}
            onClick={() => {
              paint(i);
              if (draft) setDraft({ ...draft, color: i });
              if (chosen)
                save(
                  shapes.map((s) => (s.id === chosen ? { ...s, color: i } : s)),
                );
            }}
          />
        ))}
        {tool === "text" && (
          <input
            ref={box}
            aria-label={t("Текст на кадре|Text on the frame")}
            placeholder={t("Например, поздно вышел|E.g. stepped out late")}
            maxLength={60}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        )}
        {path && draft && (
          <button
            type="button"
            className="lime"
            disabled={draft.points.length < (tool === "zone" ? 3 : 2)}
            onClick={finish}
          >
            {t("Завершить|Finish")}
          </button>
        )}
        {chosen && (
          <button type="button" onClick={remove}>
            <Trash2 />
            {t("Удалить фигуру|Delete shape")}
          </button>
        )}
        <button
          type="button"
          disabled={!past.length && !(path && draft)}
          onClick={undo}
        >
          <Undo2 />
          {t("Отменить|Undo")}
        </button>
        <button type="button" onClick={download}>
          <Download />
          {t("Скачать кадр|Download frame")}
        </button>
        {match && (
          <button
            type="button"
            onClick={() => {
              if (path) finish();
              reset();
              match();
            }}
          >
            <LayoutGrid />
            {t("На доску|To the board")}
          </button>
        )}
        <button
          type="button"
          className="dark"
          onClick={() => {
            if (path) finish();
            close();
          }}
        >
          <Check />
          {t("Готово|Done")}
        </button>
      </div>
      <small className={error ? "warn" : ""} role={error ? "alert" : undefined}>
        {error || t(hint)}
      </small>
    </div>
  );
  return { layer, bar };
}
