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
export function Field({
  d,
  frame,
  numbered = true,
}: {
  d: Drill;
  frame?: Piece[];
  numbered?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const all: Piece[] = frame ?? d.frames[0],
    count = { blue: 0, red: 0 },
    lines = guideLines(d.pitch, d.guides);
  return (
    <svg viewBox="0 0 300 150" className="pitch" aria-label={d.name} role="img">
      <defs>
        <marker
          id={id}
          markerWidth="5"
          markerHeight="5"
          refX="4"
          refY="2.5"
          orient="auto"
        >
          <path fill="white" d="M0 0L5 2.5 0 5Z" />
        </marker>
      </defs>
      <rect width="300" height="150" fill="#258060" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={50 * i} width={25} height={150} fill="#ffffff09" />
      ))}
      <g stroke="#ffffff75" fill="none" strokeWidth="1.2">
        <rect x="10" y="9" width="280" height="132" rx="1" />
        {d.pitch === "full" && (
          <>
            <path d="M150 9V141M10 37H48V113H10M290 37H252V113H290M10 56H25V94H10M290 56H275V94H290" />
            <circle cx="150" cy="75" r="23" />
          </>
        )}
        {d.pitch === "half" && (
          <path d="M10 36A39 39 0 0 1 10 114 M290 24H222V126H290 M290 50H266V100H290 M222 51Q190 75 222 99" />
        )}
      </g>
      {!!d.guides?.length && (
        <g className="guides" stroke="#c2f857" strokeWidth="1" fill="none">
          {lines.tint.map((v) => (
            <rect
              key={v.y}
              x={lines.left}
              y={v.y}
              width={lines.right - lines.left}
              height={v.height}
              fill="#c2f8572e"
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
      {[...all]
        .sort((a, b) => Number(a.x2 === undefined) - Number(b.x2 === undefined))
        .map((o) => {
          const { x, y, x2 = x, y2 = y, type } = o,
            side = type === "blue" || type === "red";
          if (type === "zone")
            return (
              <rect
                key={o.id}
                x={Math.min(x, x2)}
                y={Math.min(y, y2)}
                width={Math.abs(x2 - x)}
                height={Math.abs(y2 - y)}
                fill="#fce05246"
                stroke="#ffeb7b"
                strokeDasharray="3 2"
              />
            );
          if (o.x2 !== undefined) {
            const angle = Math.atan2(y2 - y, x2 - x),
              k = o.bend || 0;
            return (
              <path
                key={o.id}
                d={`M${x} ${y}Q${(x + x2) / 2 - Math.sin(angle) * k} ${(y + y2) / 2 + Math.cos(angle) * k} ${x2} ${y2}`}
                stroke="white"
                strokeWidth={2}
                fill="none"
                markerEnd={`url(#${id})`}
                strokeDasharray={
                  type === "pass" ? "" : type === "run" ? "6 4" : "2 3"
                }
              />
            );
          }
          return (
            <g
              key={o.id}
              transform={`translate(${x},${y})`}
              stroke="white"
              strokeWidth="1.3"
            >
              {side && (
                <>
                  {o.look !== undefined && (
                    <path
                      className="look"
                      d={cone(o.look)}
                      fill="#ffffff52"
                      stroke="none"
                    />
                  )}
                  <circle
                    r="9"
                    fill={type === "blue" ? "#143457" : "#f46441"}
                  />
                  {numbered && (
                    <text
                      textAnchor="middle"
                      y="3.2"
                      fill="white"
                      fontSize="9"
                      stroke="none"
                      fontWeight="800"
                    >
                      {++count[type]}
                    </text>
                  )}
                </>
              )}
              {type === "ball" && (
                <>
                  {o.altitude && (
                    <circle
                      r={6 + Math.min(6, o.altitude * 2)}
                      fill="none"
                      stroke="#ffec78"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle r="5" fill="white" />
                  <circle r="2.6" fill="#172937" stroke="none" />
                </>
              )}
              {type === "cone" && <path d="M0 -6L5 4H-5Z" fill="#ffb823" />}
              {type === "goal" && (
                <path fill="#fff3" d="M-6 -12H6V12H-6ZM-6 0H6M0 -12V12" />
              )}
              {type === "dummy" && (
                <>
                  <circle cy="-7" r="4" fill="#ffbc22" />
                  <rect
                    x="-5"
                    y="-3"
                    width="10"
                    height="14"
                    rx="2"
                    fill="#ffbc22"
                  />
                </>
              )}
              {type === "ladder" && (
                <path
                  fill="none"
                  stroke="#ffe145"
                  d="M-16 -5H16V5H-16ZM-8 -5V5M0 -5V5M8 -5V5"
                />
              )}
            </g>
          );
        })}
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
