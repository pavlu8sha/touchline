import { review66 } from "../src/review66.ts";
import { topics } from "../studio/catalog.js";
// Standalone, no external scripts, no uploaded data.
console.log(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Touchline · U7–U13</title>
<style>
body{background:#f3f5ef;color:#132a23;font:16px/1.45 system-ui;max-width:840px;margin:auto;padding:16px}header{background:#112f26;color:white;padding:22px;border-radius:18px}button,select,textarea{font:inherit;border-radius:8px;padding:8px;border:1px solid #bccac4}button{background:#c5f478;cursor:pointer}article{background:white;margin:20px 0;padding:20px;border-radius:16px;break-inside:avoid}svg{width:100%;max-width:460px;display:block;margin:auto}small,b{color:#186249}h2{margin:4px 0 14px}textarea{width:100%;box-sizing:border-box;display:block;margin-top:10px}p{margin:9px 0}[lang=en]{display:none}.en [lang=ru]{display:none}.en [lang=en]{display:inline}@media print{header,button{display:none}article{break-after:page;margin:0;padding:0}body{font-size:11pt;background:white}}
</style>
<header>TOUCHLINE / 66 · U7–U13
<h1>20 упражнений · Coach review</h1>
<p>Мнение тренера остаётся в открытом окне. Скачайте отзыв перед закрытием.<br>Download feedback before closing this page.</p>
<button onclick="document.body.classList.toggle('en')">RU / EN</button> <button onclick="print()">PDF</button> <button onclick="save()">Скачать отзыв / Download</button></header>`);
const pair = (s: string) =>
  s
    .split("|")
    .map((v, i) => '<span lang="' + (i ? "en" : "ru") + '">' + v + "</span>")
    .join("");
for (const [i, d] of review66.entries()) {
  const field = d.frames[0]
    .map(({ type, x, y }) =>
      type === "goal"
        ? `<rect x="${x - 3}" y="${y - 15}" width="7" height="30" stroke="white" fill="none"/>`
        : type === "cone"
          ? `<path fill="#ffd050" d="M${x} ${y - 4}l4 8h-8Z"/>`
          : `<circle cx="${x}" cy="${y}" r="${type === "ball" ? 3.5 : 6}" stroke="white" fill="${type === "blue" ? "#1268d7" : type === "red" ? "#d44035" : "white"}"/>`,
    )
    .join("");
  console.log(`<article id="${d.id}"><small>${i + 1}/20 · U${d.age}+ · ${pair(topics[d.topic])}</small><h2>${pair(d.name)}</h2><svg viewBox="0 0 300 150"><rect width="300" height="150" rx="8" fill="#207352"/><path d="M17 15H283V135H17Z M150 15V135" fill="none" stroke="#ffffff80"/>${field}</svg>
 <p>${d.field} м · ${d.size} ${pair("игр.|players")} · ${d.min} ${pair("мин|min")} · ${pair("Мячи / фишки / манишки / ворота|Balls / cones / bibs / goals")} — ${[d.balls, d.cones, d.bibs, d.goals].join(" / ")}</p>
 ${["Цель|Goal", "Организация и правила|Set-up and rules", "Подсказка|Cue", "Проще|Easier", "Сложнее|Harder"].map((s, i) => "<p><b>" + pair(s) + "</b> " + pair([d.goal, d.rules, d.cue, d.easy, d.hard][i]) + "</p>").join("")}
 <select aria-label="Review ${i + 1}"><option>—</option><option>Принять / Accept</option><option>Изменить / Revise</option><option>Убрать / Remove</option></select><textarea aria-label="Notes ${i + 1}" placeholder="Комментарий / Notes"></textarea></article>`);
}
console.log(
  `<script>function save(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(Array.from(document.querySelectorAll('article'),el=>({id:el.id,decision:el.querySelector('select').value,notes:el.querySelector('textarea').value})),null,2)],{type:'application/json'}));a.download='touchline-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}</script>`,
);
