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
    const points = d.frames[i].filter((p) => p.x2 === undefined);
    copy.querySelectorAll("g[transform]").forEach((node, k) => {
      const p = points[k],
        q = d.frames[i + 1]?.find((a) => a.id === p.id);
      if (!q) return;
      const move = document.createElementNS(ns, "animateTransform");
      move.setAttribute("attributeName", "transform");
      move.setAttribute("type", "translate");
      move.setAttribute(
        "values",
        Array.from({ length: n + 1 }, (_, j) => {
          const v = j <= i ? p : q;
          return v.x + " " + v.y;
        }).join(";"),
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
