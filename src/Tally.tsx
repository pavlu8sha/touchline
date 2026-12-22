import { Download } from "lucide-react";
import type { T } from "./Editor";
import type { Mark, Review } from "./review";
import { csv, key, kindName, tally } from "./tally";

export function Tally({
  r,
  marks,
  player,
  pick,
  t,
}: {
  r: Review;
  marks: Mark[];
  player: (id: string) => string;
  /** Shows only this type or player in the list of marks. */
  pick: (only: string, who: string) => void;
  t: T;
}) {
  const { kinds, players } = tally(r, marks),
    halves = !!r.kickoff;
  function download() {
    /* The byte order mark tells Excel that the text is UTF-8. */
    const text = "\ufeff" + csv(r, marks, player, t, t(";|,"));
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = (r.title.replace(/[^\p{L}\p{N}]+/gu, "-") || "marks") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return (
    <details className="tally">
      <summary>
        {t("Счёт событий|Event count")} · {marks.length}
      </summary>
      <table>
        <thead>
          <tr>
            <th>{t("Тип|Type")}</th>
            {halves && (
              <>
                <th>{t("1-й тайм|1st half")}</th>
                <th>{t("2-й тайм|2nd half")}</th>
              </>
            )}
            <th>{t("Всего|Total")}</th>
          </tr>
        </thead>
        <tbody>
          {kinds.map((k) => (
            <tr key={key(k)}>
              <th>
                <button type="button" onClick={() => pick(key(k), "")}>
                  {kindName(k, t)}
                </button>
              </th>
              {halves && (
                <>
                  <td>{k.first}</td>
                  <td>{k.second}</td>
                </>
              )}
              <td>{k.all}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!players.length && (
        <table>
          <thead>
            <tr>
              <th>{t("Игрок|Player")}</th>
              <th>{t("Удачно|Good")}</th>
              <th>{t("Ошибка|Mistake")}</th>
              <th>{t("Всего|Total")}</th>
            </tr>
          </thead>
          <tbody>
            {players.map((x) => (
              <tr key={x.id}>
                <th>
                  <button type="button" onClick={() => pick("", x.id)}>
                    {player(x.id)}
                  </button>
                </th>
                <td>{x.good}</td>
                <td>{x.bad}</td>
                <td>{x.all}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button type="button" onClick={download}>
        <Download />
        {t("Скачать таблицу CSV|Download CSV")}
      </button>
      <small>
        {t(
          "Открывается в Excel и Google Таблицах. В файле есть имена игроков из группы.|Opens in Excel and Google Sheets. The file includes player names from the team.",
        )}
      </small>
    </details>
  );
}
