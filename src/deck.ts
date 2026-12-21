import PptxGenJS from "pptxgenjs";
import { total, type Plan } from "./data";
import type { T } from "./Editor";

// Rasterize only the pitch. Titles, timing and notes remain editable in PowerPoint.
async function image(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", "1500");
  copy.setAttribute("height", "750");
  const original = svg.querySelectorAll("*");
  copy.querySelectorAll("*").forEach((node, i) => {
    const style = getComputedStyle(original[i]);
    for (const k of ["fill", "stroke", "font-family"])
      node.setAttribute(k, style.getPropertyValue(k));
  });
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1500;
  canvas.height = 750;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL();
}
export async function writeDeck(q: Plan, t: T, done: boolean) {
  const ppt = new PptxGenJS();
  ppt.layout = "LAYOUT_WIDE";
  ppt.author = "Touchline";
  const club = q.club || "Touchline",
    group = q.team || "U" + q.age,
    min = t("мин|min"),
    title = q.title || t("Тренировка|Session");
  function page(label: string) {
    const s = ppt.addSlide();
    s.background = { color: "202F50" };
    s.addShape(ppt.ShapeType.rect, {
      x: 0.22,
      y: 0.22,
      w: 12.89,
      h: 6.75,
      fill: { color: "FFFFFF" },
      line: { color: "8090AA", width: 2 },
    });
    const text = (
      value: string,
      x: number,
      y: number,
      w: number,
      h: number,
      fontSize: number,
      bold = false,
      center = false,
      color = "172949",
    ) =>
      s.addText(value, {
        x,
        y,
        w,
        h,
        fontSize,
        bold,
        color,
        fontFace: "Arial",
        fit: "shrink",
        align: center ? "center" : "left",
        margin: 0.04,
      });
    text(
      club.toUpperCase() + "   /   " + label,
      0.4,
      6.98,
      12.5,
      0.48,
      16,
      true,
      true,
      "FFFFFF",
    );
    return { s, text };
  }
  const cover = page(done ? t("Отчёт|Report") : t("План|Plan"));
  cover.text(group, 0.6, 1, 12.1, 1, 28, true, true);
  cover.text(title, 0.65, 2, 12, 1.6, 38, true, true);
  cover.text(q.goal, 0.8, 3.7, 11.75, 0.95, 22, false, true);
  cover.text(
    [
      q.date,
      q.players + " " + t("игр.|players"),
      total(q) + " " + min,
      q.coach,
      q.assistant,
    ]
      .filter(Boolean)
      .join("   /   "),
    0.8,
    5.2,
    11.75,
    0.9,
    17,
    false,
    true,
  );
  const diagrams = document.querySelectorAll<SVGSVGElement>(
    "dialog .drawing svg",
  );
  let index = 0;
  for (const [i, b] of q.blocks.entries()) {
    const d = b.exercise,
      { s, text } = page(group + "   ·   " + (i + 1) + " / " + q.blocks.length);
    text(title, 0.6, 0.32, 12.1, 0.72, 25, true, true);
    text(
      [
        d && Math.floor(q.players / d.size) + " × " + d.size,
        d && d.field + " " + t("м|m"),
        b.min + " " + min,
      ]
        .filter(Boolean)
        .join("    /    "),
      0.6,
      1.05,
      12.1,
      0.48,
      15,
      false,
      true,
    );
    if (d)
      s.addImage({
        data: await image(diagrams[index++]),
        x: 0.55,
        y: 2.3,
        w: 6.35,
        h: 3.175,
      });
    const x = d ? 7 : 0.9,
      w = d ? 5.75 : 11.5;
    text(
      i + 1 + ". " + (d ? t(d.name) : b.phase || t("Блок|Block")),
      x,
      1.7,
      w,
      0.75,
      20,
      true,
    );
    text(
      [
        d && t(d.rules),
        d && t(d.goal),
        d && d.easy && "− " + t(d.easy),
        d && d.hard && "+ " + t(d.hard),
        b.note,
        d && q.players % d.size
          ? t("Вне основной расстановки · |Outside initial setup · ") +
            (q.players % d.size)
          : "",
        d && d.age > q.age ? "U" + d.age + "+" : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      x,
      2.52,
      w,
      4.1,
      16,
    );
  }
  if (q.review) page(group).text(q.review, 1, 1, 11, 5.5, 22);
  await ppt.writeFile({ fileName: "Touchline.pptx" });
}
