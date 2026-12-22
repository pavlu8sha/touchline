import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Plan } from "./data";
import type { T } from "./Editor";
import { Replay } from "./Replay";
/** The whole session in 3D, one drill after another, to show the players. */
export function Show({ plan, t }: { plan: Plan; t: T }) {
  const list = plan.blocks.filter((b) => b.exercise),
    [index, go] = useState(0),
    b = list[index],
    d = b?.exercise;
  if (!d) return null;
  return (
    <div className="show3">
      <p className="stage">
        {index + 1} / {list.length} · {b.min} {t("мин|min")}
        {b.phase ? " · " + b.phase : ""}
      </p>
      <h2>{t(d.name)}</h2>
      <Replay key={index} d={d} t={t} lean />
      <p>{t(d.rules)}</p>
      {d.cue && <p className="ask">{t(d.cue)}</p>}
      <div className="actions">
        <button disabled={!index} onClick={() => go(index - 1)}>
          <ChevronLeft />
          {t("Назад|Back")}
        </button>
        <button
          className="lime"
          disabled={index === list.length - 1}
          onClick={() => go(index + 1)}
        >
          {t("Дальше|Next")}
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
