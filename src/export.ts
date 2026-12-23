import { trajectory, possession } from "./spatial";
import type { Drill } from "./data";
const ns = "http://www.w3.org/2000/svg";
// Each SVG group shows for one interval. Movers interpolate using the same IDs as playback.
export function exportMotion(d: Drill) {
  const fields = Array.from(
    document.querySelectorAll<SVGSVGElement>(".frames svg"),
  );
  const out = document.createElementNS(ns, "svg");
  out.setAttribute("viewBox", "0 0 300 150");
  out.setAttribute("width", "1200");
  out.setAttribute("height", "600");
  const n = fields.length;
  fields.forEach((field, i) => {
    const g = document.createElementNS(ns, "g");
    const show = document.createElementNS(ns, "animate");
    show.setAttribute("attributeName", "opacity");
    show.setAttribute(
      "values",
      fields.map((_, j) => (i === j ? "1" : "0")).join(";"),
    );
    show.setAttribute("calcMode", "discrete");
    show.setAttribute("dur", n * (d.tempo ?? 1.4) + "s");
    show.setAttribute("repeatCount", "indefinite");
    g.setAttribute("opacity", i ? "0" : "1");
    g.append(show);
    const copy = field.cloneNode(true) as SVGSVGElement;
    const points = d.frames[i].filter(
      (p) => p.x2 === undefined && p.type !== "zone",
    );
    copy.querySelectorAll("g[data-piece]").forEach((node, k) => {
      const p = points[k],
        q = d.frames[i + 1]?.find((a) => a.id === p.id);
      if (!q) return;
      const move = document.createElementNS(ns, "animateTransform");
      move.setAttribute("attributeName", "transform");
      move.setAttribute("type", "translate");
      const ball = p.type === "ball" ? possession(d, i, p) : undefined;
      const samples = q.motion || ball ? 40 : 1;
      const times = Array.from(
        { length: samples + 1 },
        (_, j) => i + j / samples,
      );
      if (i > 0) times.unshift(0);
      if (i + 1 < n) times.push(n);
      move.setAttribute("keyTimes", times.map((t) => t / n).join(";"));
      move.setAttribute(
        "values",
        times
          .map((t) => {
            const u = Math.max(0, Math.min(1, t - i));
            const v = ball?.at(u) ?? trajectory(p, q, u);
            return v.x + " " + v.y;
          })
          .join(";"),
      );
      move.setAttribute("dur", n * (d.tempo ?? 1.4) + "s");
      move.setAttribute("repeatCount", "indefinite");
      node.appendChild(move);
    });
    g.append(...Array.from(copy.childNodes));
    out.append(g);
  });
  const a = document.createElement("a");
  a.href =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(out));
  a.download = "touchline-motion.svg";
  a.click();
}
