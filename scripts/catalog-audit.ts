import { library } from "../src/program.ts";
import { methods } from "../src/cycle.ts";
import { fieldwork } from "../src/fieldwork.ts";
import { academy } from "../src/academy.ts";
import { readDrill } from "../src/data.ts";
const all = [...library, ...methods, ...fieldwork, ...academy].map(readDrill);
const counts = (key: "topic" | "age") =>
  Object.entries(Object.groupBy(all, (d) => d[key]))
    .map(([k, v]) => k + "=" + v!.length)
    .join(", ");
const missing = all.filter((d) =>
  [d.name, d.goal, d.cue, d.rules, d.easy, d.hard].some(
    (s) => s.split("|").filter((x) => x.trim()).length !== 2,
  ),
);
console.log("# Аудит исходного каталога\n");
console.log(
  "Карточек",
  all.length,
  "уникальных ID",
  new Set(all.map((d) => d.id)).size,
  "уникальных названий",
  new Set(all.map((d) => d.name)).size,
);
console.log("\nВозраст начала", counts("age"));
console.log("\nТемы", counts("topic"));
console.log(
  "\nНеполные пары RU/EN",
  missing.length,
  ...missing.map((d) => d.id),
);
console.log(
  "\n|ID|U|Тема|Цель|Игроки|Поле|Мин|Мячи/фишки/манишки/ворота|\n|---|---|---|---|---|---|---|---|",
);
for (const d of all)
  console.log(
    "|" +
      [
        d.id,
        d.age,
        d.topic,
        d.goal.split("|")[0],
        d.size,
        d.field,
        d.min,
        [d.balls, d.cones, d.bibs, d.goals].join("/"),
      ].join("|") +
      "|",
  );
