import { playback } from "./spatial";
import { useMemo, useId, useState, useEffect } from "react";
import { type Piece, type Drill } from "./data";
import { guideLines } from "./guides.ts";
/** What the player sees: 70° wide, 42 units long. */
function cone(look: number) {
  const at = (k: number) => {
    const a = ((look + k) * Math.PI) / 180;
    return (42 * Math.cos(a)).toFixed(1) + " " + (42 * Math.sin(a)).toFixed(1);
  };
  return `M0 0L${at(-35)}A42 42 0 0 1 ${at(35)}Z`;
}
/** Colours of the two squads, shared with the board tools. */
export const kits = { blue: "#1b4fc4", red: "#f04a23" };
type Point = { x: number; y: number };
/** The arrow as a quadratic curve, cut where it would run under a player. */
function route(o: Piece, all: Piece[], big: number) {
  const { x, y, x2 = x, y2 = y, bend = 0 } = o,
    angle = Math.atan2(y2 - y, x2 - x),
    a = { x, y },
    b = { x: x2, y: y2 },
    c = {
      x: (x + x2) / 2 - Math.sin(angle) * bend,
      y: (y + y2) / 2 + Math.cos(angle) * bend,
    };
  const mix = (p: Point, q: Point, t: number) => ({
    x: p.x + (q.x - p.x) * t,
    y: p.y + (q.y - p.y) * t,
  });
  const at = (t: number) => mix(mix(a, c, t), mix(c, b, t), t);
  /* Room for the figure and a little air before the arrowhead. */
  const cut = (end: Point, from: number, step: number, room: number) => {
    const who = all.find(
      (p) =>
        (p.type === "blue" || p.type === "red") &&
        Math.hypot(p.x - end.x, p.y - end.y) < 9,
    );
    let t = from;
    if (who)
      while (
        Math.abs(t - from) < 0.4 &&
        Math.hypot(at(t).x - who.x, at(t).y - who.y) < room
      )
        t += step;
    return t;
  };
  const from = cut(a, 0, 0.02, 11 * big),
    to = cut(b, 1, -0.02, 13 * big);
  /* The control point of the piece between two moments of a quadratic. */
  const middle = mix(mix(a, c, from), mix(c, b, from), to);
  return { at, from, to, start: at(from), middle, end: at(to) };
}
const n1 = (n: number) => +n.toFixed(1);
/** Coaches draw a dribble as a wavy line that ends straight. */
function wave({ at, from, to }: ReturnType<typeof route>) {
  const N = 72,
    line = Array.from({ length: N + 1 }, (_, i) =>
      at(from + ((to - from) * i) / N),
    );
  let long = 0;
  const along = line.map((p, i) =>
    i ? (long += Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y)) : 0,
  );
  const waves = Math.max(1, Math.round((long - 9) / 9));
  return line
    .map((p, i) => {
      const next = line[Math.min(N, i + 1)],
        last = line[Math.max(0, i - 1)],
        m = Math.hypot(next.x - last.x, next.y - last.y) || 1,
        k = Math.min(1, along[i] / Math.max(1, long - 9)),
        off = k < 1 ? 2.3 * Math.sin(k * waves * 2 * Math.PI) : 0;
      return `${i ? "L" : "M"}${n1(p.x - ((next.y - last.y) / m) * off)} ${n1(p.y + ((next.x - last.x) / m) * off)}`;
    })
    .join("");
}
/** Degrees clockwise from the right: along an own arrow, else at the ball. */
function facing(o: Piece, all: Piece[]) {
  if (o.look !== undefined) return o.look;
  const near = (p: Piece) => Math.hypot(p.x - o.x, p.y - o.y),
    own = all.find(
      (p) => p.x2 !== undefined && p.type !== "zone" && near(p) < 9,
    ),
    ball = all
      .filter((p) => p.type === "ball")
      .sort((a, b) => near(a) - near(b))[0];
  const to = own ? { x: own.x2!, y: own.y2! } : ball;
  if (to && Math.hypot(to.x - o.x, to.y - o.y) > 2)
    return (Math.atan2(to.y - o.y, to.x - o.x) * 180) / Math.PI;
  return o.type === "blue" ? 0 : 180;
}
/** The part of the pitch where the drill happens, for small pictures. */
export function closeUp(d: Drill, ratio = 4 / 3) {
  const all = d.frames.flat(),
    xs = all.flatMap((p) => [p.x, p.x2 ?? p.x]),
    ys = all.flatMap((p) => [p.y, p.y2 ?? p.y]);
  if (!all.length) return `${75 - 75 * ratio + 75} 0 ${150 * ratio} 150`;
  const left = Math.min(...xs) - 20,
    right = Math.max(...xs) + 20,
    top = Math.min(...ys) - 20,
    bottom = Math.max(...ys) + 20;
  const w = Math.max(right - left, (bottom - top) * ratio, 110),
    h = w / ratio;
  return [(left + right - w) / 2, (top + bottom - h) / 2, w, h]
    .map(n1)
    .join(" ");
}
const shade = "#06281459";
/** A player from above: shoulders, head to the front, number on the back. */
function Player({
  o,
  turn,
  label,
}: {
  o: Piece;
  turn: number;
  label?: number;
}) {
  const a = (turn * Math.PI) / 180,
    front = (n: number) => ({
      cx: n1(Math.cos(a) * n),
      cy: n1(Math.sin(a) * n),
    }),
    spin = `rotate(${n1(turn)})`,
    side = o.type === "blue" ? "blue" : "red";
  return (
    <>
      {o.look !== undefined && (
        <path className="look" d={cone(o.look)} fill="#ffffff52" />
      )}
      <ellipse
        className="shade"
        cx="1.6"
        cy="2.6"
        rx="8.6"
        ry="10.6"
        transform={spin}
        fill={shade}
      />
      <path
        className="arms"
        transform={spin}
        d="M1 -9.4Q6.5 -10 7.6 -6.2M1 9.4Q6.5 10 7.6 6.2"
        fill="none"
        stroke="#d99b72"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        className={"kit " + side}
        transform={spin}
        d="M-6.8 -5.5Q-6.6 -11 -.6 -11.2Q4.4 -11 4.9 -7.4Q5.6 0 4.9 7.4Q4.4 11 -.6 11.2Q-6.6 11 -6.8 5.5Q-7.9 0 -6.8 -5.5Z"
        fill={kits[side]}
        stroke="white"
        strokeWidth="1.1"
      />
      <circle className="head" {...front(6)} r="3.9" fill="#3a2418" />
      <circle className="face" {...front(7.6)} r="2.5" fill="#d99b72" />
      {label !== undefined && (
        <text
          className={side}
          x={n1(-Math.cos(a) * 1.7)}
          y={n1(-Math.sin(a) * 1.7 + 3.5)}
          textAnchor="middle"
          fill="white"
          fontSize="10"
          fontWeight="800"
        >
          {label}
        </text>
      )}
    </>
  );
}
function Thing({ o }: { o: Piece }) {
  if (o.type === "ball") {
    const up = Math.min(12, (o.altitude ?? 0) * 4),
      r = 4.3 + Math.min(2.6, (o.altitude ?? 0) * 0.8);
    return (
      <>
        {/* The shadow slides away as the ball rises. */}
        <circle
          cx={1 + up}
          cy={1.8 + up}
          r="4.3"
          className="shade"
          fill={shade}
        />
        <circle r={r} fill="white" stroke="#10241a" strokeWidth=".8" />
        <path
          transform={`scale(${n1(r / 4.3)})`}
          d="M0 -1.9L1.8 -.6L1.1 1.5H-1.1L-1.8 -.6Z"
          fill="#10241a"
        />
        <path
          transform={`scale(${n1(r / 4.3)})`}
          d="M0 -1.9V-4M1.8 -.6L3.8 -1.2M1.1 1.5L2.4 3.3M-1.1 1.5L-2.4 3.3M-1.8 -.6L-3.8 -1.2"
          stroke="#10241a"
          strokeWidth=".8"
        />
      </>
    );
  }
  if (o.type === "cone")
    return (
      <>
        <circle cx=".9" cy="1.5" r="4.6" className="shade" fill={shade} />
        <circle r="4.6" fill="#ff9d0a" />
        <circle r="3.2" fill="none" stroke="#ffd27a" strokeWidth=".9" />
        <circle r="1.5" className="hole" fill="#1c6a38" />
      </>
    );
  if (o.type === "goal") {
    /* Opens towards the middle of the pitch. */
    const k = o.x < 150 ? 1 : -1;
    return (
      <>
        <path
          d={`M${5 * k} -13H${-5 * k}L${-7 * k} -11V11L${-5 * k} 13H${5 * k}Z`}
          fill="#ffffff38"
        />
        <path
          className="net"
          d={`M${2 * k} -13V13M${-1.2 * k} -13V13M${-4.4 * k} -12.6V12.6M${5 * k} -8.7H${-7 * k}M${5 * k} -4.4H${-7 * k}M${5 * k} 0H${-7 * k}M${5 * k} 4.4H${-7 * k}M${5 * k} 8.7H${-7 * k}`}
          stroke="#ffffff8c"
          strokeWidth=".6"
        />
        <path
          d={`M${5 * k} -13H${-5 * k}L${-7 * k} -11V11L${-5 * k} 13H${5 * k}`}
          fill="none"
          stroke="#ffffffb8"
          strokeWidth="1"
        />
        <path
          d={`M${5 * k} -13.6V13.6`}
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </>
    );
  }
  if (o.type === "dummy")
    return (
      <>
        <ellipse
          cx="2"
          cy="10"
          rx="7"
          ry="2.6"
          className="shade"
          fill={shade}
        />
        <path
          d="M-3.4 -6.4A3.7 3.7 0 1 1 3.4 -6.4Q7 -5.4 7 -1.6V4.4Q7 6.4 5 6.4H-5Q-7 6.4 -7 4.4V-1.6Q-7 -5.4 -3.4 -6.4Z"
          fill="#ffd21a"
        />
        <path d="M0 6.4V10M-4.4 10H4.4" stroke="#10241a" strokeWidth="1.5" />
        <path d="M-7 -.4H7M-7 2.4H7" stroke="#10241a40" strokeWidth=".9" />
      </>
    );
  return (
    <>
      <path
        d="M-15.4 -3.4H16.6V6.6H-15.4Z"
        className="shade"
        fill="#06281430"
      />
      <path
        fill="none"
        stroke="#ffd21a"
        strokeWidth="1.7"
        d="M-16 -5V5M-9.6 -5V5M-3.2 -5V5M3.2 -5V5M9.6 -5V5M16 -5V5"
      />
      <path
        stroke="#10241a"
        strokeWidth="1.1"
        d="M-16.6 -5H16.6M-16.6 5H16.6"
      />
    </>
  );
}
export function Field({
  d,
  frame,
  numbered = true,
  close = false,
}: {
  d: Drill;
  frame?: Piece[];
  numbered?: boolean;
  /** Show only the busy part of the pitch, larger; "tiny" is for list rows. */
  close?: boolean | "tiny";
}) {
  const id = useId().replace(/:/g, "");
  const all: Piece[] = frame ?? d.frames[0],
    count = { blue: 0, red: 0 },
    lines = guideLines(d.pitch, d.guides),
    view = close
      ? closeUp(d, close === "tiny" ? 1.7 : undefined)
      : "0 0 300 150",
    /* A wide drill in a small picture gets larger figures. */
    big = close
      ? Math.min(
          close === "tiny" && d.size < 8 ? 2.4 : 1.7,
          Math.max(
            1,
            +(+view.split(" ")[2] / (close === "tiny" ? 105 : 165)).toFixed(2),
          ),
        )
      : 1;
  const head = (name: string, fill: string) => (
    <marker
      id={id + name}
      viewBox="0 0 9 9"
      markerWidth={9 * big}
      markerHeight={9 * big}
      refX="3.6"
      refY="4"
      orient="auto"
      markerUnits="userSpaceOnUse"
    >
      <path className={name} fill={fill} d="M0 0L8.4 4 0 8 1.7 4Z" />
    </marker>
  );
  const drawn = (o: Piece) => {
    const { x, y, x2 = x, y2 = y, type } = o;
    if (type === "zone")
      return (
        <rect
          key={o.id}
          x={Math.min(x, x2)}
          y={Math.min(y, y2)}
          width={Math.abs(x2 - x)}
          height={Math.abs(y2 - y)}
          rx="1.5"
          fill="#ffe14d3d"
          stroke="#ffe14d"
          strokeWidth="1.1"
          strokeDasharray="4 2.5"
        />
      );
    const way = route(o, all, big),
      { start, middle, end } = way,
      run = type === "run";
    return (
      <path
        key={o.id}
        className={type}
        d={
          type === "dribble"
            ? wave(way)
            : `M${n1(start.x)} ${n1(start.y)}Q${n1(middle.x)} ${n1(middle.y)} ${n1(end.x)} ${n1(end.y)}`
        }
        stroke={run ? "#ffe14d" : "white"}
        strokeWidth={(type === "pass" ? 2.2 : 1.9) * big}
        fill="none"
        strokeLinejoin="round"
        markerEnd={`url(#${id}${run ? "run" : "pass"})`}
        strokeDasharray={run ? `${n1(5.5 * big)} ${n1(3.5 * big)}` : undefined}
      />
    );
  };
  return (
    <svg
      viewBox={view}
      className={close ? "pitch close" : "pitch"}
      aria-label={d.name}
      role="img"
    >
      <defs>
        {head("pass", "white")}
        {head("run", "#ffe14d")}
      </defs>
      <rect
        x={close ? -300 : 0}
        y={close ? -300 : 0}
        width={close ? 900 : 300}
        height={close ? 750 : 150}
        fill="#2b8747"
      />
      {/* Mown both ways, like a real pitch. */}
      <path
        className="mown"
        fill="#ffffff12"
        d={Array.from(
          { length: close ? 18 : 6 },
          (_, i) =>
            `M${50 * i - (close ? 300 : 0)} ${close ? -300 : 0}h25v${close ? 750 : 150}h-25Z`,
        ).join("")}
      />
      <g stroke="#ffffffb0" fill="none" strokeWidth={1.3 * big}>
        <rect x="10" y="9" width="280" height="132" />
        {d.pitch === "full" && (
          <>
            <path d="M150 9V141M10 37H48V113H10M290 37H252V113H290M10 56H25V94H10M290 56H275V94H290M48 65Q56 75 48 85M252 65Q244 75 252 85" />
            <circle cx="150" cy="75" r="23" />
            <path
              stroke="none"
              fill="#ffffffb0"
              d="M148.6 75a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0M36.8 75a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0M260.8 75a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0"
            />
          </>
        )}
        {d.pitch === "half" && (
          <path d="M10 36A39 39 0 0 1 10 114 M290 24H222V126H290 M290 50H266V100H290 M222 51Q190 75 222 99" />
        )}
      </g>
      {!!d.guides?.length && (
        <g className="guides" stroke="#ffe14d" strokeWidth="1" fill="none">
          {lines.tint.map((v) => (
            <rect
              key={v.y}
              x={lines.left}
              y={v.y}
              width={lines.right - lines.left}
              height={v.height}
              fill="#ffe14d2e"
              stroke="none"
            />
          ))}
          <path
            strokeDasharray="5 3"
            d={
              lines.x
                .map((x) => `M${x} ${lines.top}V${lines.bottom}`)
                .join("") +
              lines.y.map((y) => `M${lines.left} ${y}H${lines.right}`).join("")
            }
          />
        </g>
      )}
      {/* Zones, then arrows, then everything that stands on the grass. */}
      {all.filter((o) => o.type === "zone").map(drawn)}
      {all.filter((o) => o.type !== "zone" && o.x2 !== undefined).map(drawn)}
      {all
        .filter((o) => o.x2 === undefined && o.type !== "zone")
        .map((o) => (
          <g
            key={o.id}
            data-piece={o.type}
            transform={
              `translate(${o.x},${o.y})` + (big > 1 ? ` scale(${big})` : "")
            }
          >
            {o.type === "blue" || o.type === "red" ? (
              <Player
                o={o}
                turn={facing(o, all)}
                label={numbered ? ++count[o.type as "blue" | "red"] : undefined}
              />
            ) : (
              <Thing o={o} />
            )}
          </g>
        ))}
    </svg>
  );
}
export function Motion({ d }: { d: Drill }) {
  const play = useMemo(() => playback(d), [d]);
  const [pos, set] = useState(0);
  useEffect(() => {
    if (d.frames.length < 2) return;
    let handle = 0,
      start = performance.now();
    const loop = (n: number) => {
      set(
        Math.min(
          (Math.max(0, n - start) / ((d.tempo ?? 1.4) * 1000)) %
            d.frames.length,
          d.frames.length - 1,
        ),
      );
      handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(handle);
  }, [d]);
  return (
    <Field d={d} frame={play.at(pos / Math.max(1, d.frames.length - 1))} />
  );
}
