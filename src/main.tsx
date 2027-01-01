import { Microcycle } from "./Microcycle";
import { RondoLab } from "./RondoLab";
import { DuelLab } from "./DuelLab";
import { kids } from "./kids";
import { ask } from "./ask";
import type { RecordIndex } from "./method";
import { fieldwork } from "./fieldwork";
import { MethodPlanner } from "./MethodPlanner";
import { Market } from "./Market";
import { Store, Clapperboard, Menu, Minus } from "lucide-react";
import { Analysis } from "./Analysis";
import { Voice } from "./Voice";
import { Video } from "./Video";
import { Welcome } from "./Welcome";
import { Replay } from "./Replay";
import { Show } from "./Show";
import { academy } from "./academy";
import { Month, Workshop } from "./Workshop";
import { methods, cycle, pathways } from "./cycle";
import { sample, sessions } from "./club";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  Box,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock3,
  Database,
  ArrowDown,
  ArrowUp,
  Heart,
  Languages,
  LayoutGrid,
  NotebookPen,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
  Pencil,
  Play,
  Copy,
  Check,
  Shuffle,
  Share2,
  Sparkles,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import "./layout.css";
import "@fontsource-variable/sofia-sans-extra-condensed/index.css";
import "./look.css";
import { scenes } from "./scenes";
import { SessionSheet, SheetTools } from "./SessionSheet";
import { topics, levels } from "../studio/catalog";
import {
  validate,
  migrate,
  empty,
  fresh,
  today,
  uid,
  completed,
  inventory,
  drillEquipment,
  total,
  lastUsed,
  type Data,
  type Drill,
  type Plan,
  readPlan,
} from "./data";
import { library, paths, phases, template, weeks } from "./program";
import { Field, Motion } from "./Field";
import { Editor } from "./Editor";
import { Compose } from "./Compose";
import { Roll, RollCall, TeamPicker, Teams } from "./Teams";
import { planTeam, unavailableTeam, selectTeam, present, rollFor } from "./teams.ts";
import { Origin, Shared, SharedDrill, ShareDrill, ShareLink } from "./Share";
import { derive, locked, taken } from "./credit.ts";
import { decode, decodeDrill, drillMark, mark } from "./share.ts";
import { FolderBar, FolderPicker } from "./Folders";
import { Session, unlockSound } from "./Session";
import {
  type Live,
  actual as liveMinutes,
  begin,
  pause,
  store,
  stored,
} from "./live.ts";
import { Cloud } from "./Cloud";
import { Adapt, StockFields, Shortage, DrillEquipment, describe } from "./Adapt";
const key = "touchline.v2";
let previous: string | null = null;
function boot() {
  try {
    previous = localStorage.getItem(key);
    return previous === null
      ? migrate(
          localStorage.getItem("touchline.workspace.v1"),
          localStorage.getItem("touchline.plans.v1"),
        )
      : validate(JSON.parse(previous));
  } catch {
    return null;
  }
}
const initial = boot();
const tabs = [
  "Упражнения|Exercises",
  "Мои планы|Plans",
  "Календарь|Calendar",
  "Журнал|Journal",
  "Методика|Guides",
  "Мои данные|My data",
  "Витрина|Market",
  "Разбор видео|Video review",
  "Группы|Teams",
];
const icons = [
  LayoutGrid,
  ClipboardList,
  CalendarDays,
  NotebookPen,
  BookOpen,
  Database,
  Store,
  Clapperboard,
  Users,
];
/** Everyday tabs first, then review and reference. */
const order = [0, 1, 2, 3, 8, 7, 4, 6, 5];
/** Live 3D scenes: the screen each one opens, its name and what it shows. */
const labs: [number, string, string][] = [
  [
    8,
    "Рондо 3×1|Rondo 3v1",
    "3D: передачи и приём|3D: passing and first touch",
  ],
  [
    7,
    "Дуэль у ворот|Goal duel",
    "3D: удар, вратарь, защита|3D: shot, keeper, defender",
  ],
];
let pilot: Drill[] = [];
let catalogue = [...library, ...methods, ...academy, ...fieldwork];
const route = new URLSearchParams(location.search);
function App() {
  const [data, set] = useState<Data>(initial ?? fresh()),
    [fault, fail] = useState(!initial),
    [page, tab] = useState(route.has("account") ? 5 : 0),
    [en, lang] = useState(route.get("lang") === "en"),
    [modal, show] = useState(""),
    [selected, pick] = useState<Drill>(),
    [slot, edit] = useState(-1);
  // Phones show one thing at a time: the page, the plan or the menu.
  const [planning, setPlanning] = useState(false),
    [menu, setMenu] = useState(false);
  const [query, search] = useState(""),
    [topic, filter] = useState(0),
    [mode, scope] = useState(0),
    [level, rank] = useState(0),
    [fits, match] = useState(false),
    [equipmentFits, setEquipmentFits] = useState(false),
    [duration, limit] = useState(0);
  const [spatial, setSpatial] = useState(false),
    [frameIndex, framePick] = useState(0);
  const [record, log] = useState(empty),
    [times, minutes] = useState<number[]>([]),
    [date, day] = useState(today),
    [toast, say] = useState(""),
    [pending, setPending] = useState<Data>(),
    [print, preview] = useState<Plan>(),
    [animate, play] = useState(false);
  // Recovery points are account-bound until explicitly restored. A local JSON
  // preview is not: switching accounts must not discard an independent file.
  const pendingToken = useRef(0);
  const pendingActor = useRef<(() => boolean) | undefined>(undefined);
  function offer(value: Data | undefined) {
    pendingToken.current++; pendingActor.current = undefined; setPending(value);
  }
  function offerCloud(value: Data, current: () => boolean) {
    if (!current()) return;
    pendingToken.current++; pendingActor.current = current; setPending(value);
  }
  function invalidateCloudOffer() { if (pendingActor.current) offer(undefined); }
  const popup = useRef<HTMLDialogElement>(null);
  const t = (s: string) => s.split("|")[+en] ?? s;
  const p = data.draft,
    list = [...data.own, ...catalogue],
    min = t("мин|min");
  const actual = total(p);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ru";
  }, [en]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => say(""), 5000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => {
      if (fault || modal === "edit" || modal === "log") {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [fault, modal]);
  useEffect(() => {
    const el = popup.current!;
    if (modal) {
      el.showModal();
      el.scrollTop = 0;
      if (!history.state?.popup) history.pushState({ popup: true }, "");
    }
    const back = () => {
      el.close();
      show("");
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      if (modal) el.close();
    };
  }, [modal]);
  function close() {
    if (history.state?.popup) history.back();
    else show("");
  }
  function commit(change: Partial<Data>) {
    const next = { ...data, ...change };
    try {
      const parsed = validate(next);
      if (fault || localStorage.getItem(key) !== previous) throw Error();
      const value = JSON.stringify(parsed);
      localStorage.setItem(key, value);
      previous = value;
      set(parsed);
      return true;
    } catch {
      fail(true);
      set(next);
      setPlanning(false);
      window.scrollTo(0, 0);
      return false;
    }
  }
  /* One step back, offered only until something else changes. */
  const [live, setLive] = useState<Live | undefined>(() => stored(readPlan));
  function run(l?: Live) {
    store(l);
    setLive(l);
  }
  useEffect(() => {
    /* A reload in the middle of a session goes straight back to the clock. */
    if (live && live.since !== null) show("live");
  }, []);
  /* Plans that arrive as a link, and the one being sent. */
  const [shared, receive] = useState<Plan>(),
    [sending, send] = useState<Plan>();
  const [scheme, receiveScheme] = useState<Drill>();
  useEffect(() => {
    const read = () => {
      if (location.hash.startsWith(drillMark))
        return void decodeDrill(
          location.hash.slice(drillMark.length),
          catalogue,
        ).then(
          (d) => {
            if (catalogue.some((c) => c.id === d.id)) {
              clearLink();
              return inspect(d);
            }
            receiveScheme(d);
            show("scheme");
          },
          () => {
            clearLink();
            say(
              t(
                "Ссылка на схему повреждена или обрезана. Попросите прислать её ещё раз.|This drawing link is damaged or cut. Ask for it again.",
              ),
            );
          },
        );
      if (!location.hash.startsWith(mark)) return;
      decode(location.hash.slice(mark.length), catalogue).then(
        (q) => {
          receive(q);
          show("shared");
        },
        () => {
          clearLink();
          say(
            t(
              "Ссылка на план повреждена или обрезана. Попросите прислать её ещё раз.|This plan link is damaged or cut. Ask for it again.",
            ),
          );
        },
      );
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  /* The link stays in the address while its plan is open, so a reload on the
     pitch shows it again. */
  const wasShared = useRef(false);
  useEffect(() => {
    const linked = modal === "shared" || modal === "scheme";
    if (wasShared.current && !linked) clearLink();
    wasShared.current = linked;
  }, [modal]);
  function share(q: Plan) {
    send(q);
    show("share");
  }
  const [newer, announce] = useState(false);
  useEffect(() => {
    const show = () => announce(true);
    window.addEventListener("touchline-update", show);
    return () => window.removeEventListener("touchline-update", show);
  }, []);
  const [undo, offerUndo] = useState<{ back: Partial<Data>; at: string }>();
  function undoable(change: Partial<Data>, text: string) {
    const back = Object.fromEntries(
      Object.keys(change).map((k) => [k, data[k as keyof Data]]),
    ) as Partial<Data>;
    if (!commit(change)) return;
    offerUndo({ back, at: previous! });
    say(text);
  }
  function draft(q: Partial<Plan>) {
    commit({ draft: { ...p, ...q } });
  }
  const navigate = (i: number) => {
    tab(i);
    search("");
    setPlanning(false);
    setMenu(false);
    window.scrollTo(0, 0);
  };
  function showPlan() {
    setPlanning(true);
    setMenu(false);
    window.scrollTo(0, 0);
  }
  /* A saved draft can be replaced without a question. */
  const saved = data.plans.some((q) => JSON.stringify(q) === JSON.stringify(p));
  async function open(q: Plan, sure = false) {
    if (
      !sure &&
      (p.blocks.length || p.title) &&
      !saved &&
      !(await ask(
        t,
        "Черновик не сохранён. Заменить его?|The draft is not saved. Replace it?",
        "Заменить|Replace",
      ))
    )
      return false;
    if (!commit({ draft: q })) return false;
    navigate(0);
    showPlan();
    document.querySelector("aside")?.scrollTo(0, 0);
    return true;
  }
  function add(d: Drill, extra: Partial<Data> = {}, i = -1) {
    const blocks = p.blocks.slice();
    const b = {
      ...(i < 0 ? { note: "" } : blocks[i]),
      exercise: d,
      min: d.min,
    };
    if (i < 0) blocks.push(b);
    else blocks[i] = b;
    undoable(
      { ...extra, draft: { ...p, blocks } },
      t("В плане|In plan") + " · " + t(d.name),
    );
  }
  function draw(d?: Drill, i = -1) {
    if (d && locked(d))
      return say(
        t(
          "Автор просит не менять эту схему|The author asks not to change this drawing",
        ),
      );
    pick(d);
    edit(i);
    show("edit");
  }
  function save() {
    if (!p.title.trim() || !p.blocks.length)
      return say(
        t("Укажите название и добавьте блок|Enter a name and add a block"),
      );
    if (commit({ plans: [p, ...data.plans.filter((a) => a.id !== p.id)] }))
      say(t("План сохранён|Plan saved"));
  }
  function logForm(q: Plan) {
    log({
      ...q,
      method: q.method ? { ...q.method, outcome: undefined } : undefined,
      date: q.date && q.date <= today() ? q.date : today(),
      team: q.team || "U" + q.age,
    });
    minutes(q.blocks.map((b) => b.min));
    show("log");
  }
  function download(obj: Data) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(obj)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Touchline-" + today() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function restore() {
    if (!pending || fault) return;
    const token = pendingToken.current, actor = pendingActor.current;
    const current = () => token === pendingToken.current && (!actor || actor());
    if (!current()) return;
    if (
      !(await ask(
        t,
        "Заменить локальные данные? Перед заменой будет скачана текущая копия.|Replace local data? Current data will be downloaded first.",
        "Заменить|Replace",
      ))
    )
      return;
    if (!current()) return;
    download(data);
    if (commit(pending)) {
      offer(undefined);
      say(t("Библиотека восстановлена|Library restored"));
    }
  }
  function detail(d: Drill) {
    return (
      <>
        <div className="tags">
          <span>{t(topics[d.topic])}</span>
          <span>U{d.age}+</span>
          <span>
            {d.size} {t("игр.|players")}
          </span>
          <span>
            {d.min} {min}
          </span>
          <span>
            {d.field} {t("м|m")}
          </span>
        </div>
        <Origin d={d} t={t} />
        <h3>{t(d.goal)}</h3>
        <p>{t(d.rules)}</p>
        <div className="gear">
          <b>{t("На площадку|Per grid")}</b>
          {(
            [
              ["Мячи|Balls", d.balls],
              ["Фишки|Cones", d.cones],
              ["Манишки|Bibs", d.bibs],
              ["Ворота|Goals", d.goals],
            ] as const
          ).map(
            ([name, n]) =>
              n > 0 && (
                <span key={name}>
                  {t(name)} × {n}
                </span>
              ),
          )}
        </div>
        <DrillEquipment d={d} p={p} t={t} />
        <dl className="points">
          {[d.cue, d.easy, d.hard].map(
            (v, i) =>
              v && (
                <div key={i}>
                  <dt>
                    {t(
                      ["Вопрос|Question", "Проще|Easier", "Сложнее|Harder"][i],
                    )}
                  </dt>
                  <dd>{t(v)}</dd>
                </div>
              ),
          )}
        </dl>
      </>
    );
  }
  function kit(q: Plan) {
    const gear = Object.entries(inventory(q));
    return (
      <div className="kit">
        {gear.map(
          ([k, v], i) =>
            v > 0 && (
              <span key={k}>
                {t(
                  [
                    "Мячи|Balls",
                    "Фишки|Cones",
                    "Ворота|Goals",
                    "Манишки|Bibs",
                    "Манекены|Dummies",
                    "Лестницы|Ladders",
                  ][
                    [
                      "balls",
                      "cones",
                      "goals",
                      "bibs",
                      "dummy",
                      "ladder",
                    ].indexOf(k)
                  ],
                )}{" "}
                × {v}
              </span>
            ),
        )}
        <Shortage q={q} t={t} />
      </div>
    );
  }
  const warning = (d: Drill, q: Plan) => describe(d, q, t);
  const [layout, setLayout] = useState(0),
    [paperField, switchField] = useState(false);
  const [isReport, report] = useState(false);
  const [settings, setSettings] = useState(false);
  function summary(q: Plan) {
    return (
      <SessionSheet
        light={paperField}
        view={layout}
        q={q}
        t={t}
        kit={kit(q)}
        warning={warning}
        done={isReport}
      />
    );
  }
  const [cloudStatus, reportCloud] = useState("");
  const [path, setPath] = useState(-1),
    [variant, variantSet] = useState(-1),
    [visible, more] = useState(24),
    [compact, density] = useState(false),
    [sifting, sift] = useState(false),
    [folder, openFolder] = useState("");
  const filed = data.folders?.find((f) => f.id === folder);
  useEffect(
    () => more(24),
    [mode, path, variant, topic, level, duration, query, fits, equipmentFits, folder, p.stock, p.players],
  );
  const found = list.filter(
    (d) =>
      (!mode ||
        (mode === 1
          ? data.own.some((o) => o.id === d.id)
          : mode === 5
            ? kids.some((m) => m.id === d.id)
            : mode === 3
              ? methods.some((m) => m.id === d.id) &&
                (path < 0 || pathways[path].keys.includes(d.id.slice(7)))
              : mode === 4
                ? (variant === -1 && pilot.some(x => x.id === d.id)) || d.id.startsWith("academy-v1-") &&
                  (variant === -1 || d.id.endsWith("-" + variant))
                : mode === 9 ? pilot.some(x => x.id === d.id) : mode === 6
                  ? fieldwork.some((x) => x.id === d.id)
                  : data.favorites.includes(d.id))) &&
      (!filed || filed.drills.includes(d.id)) &&
      (!topic || d.topic === topic) &&
      (!fits || !warning(d, p)) &&
      (!equipmentFits || !drillEquipment(d, p).lack.length) &&
      (!level || d.level === level) &&
      (!duration || d.min <= duration) &&
      [d.name, d.goal, d.rules, d.cue, d.easy, d.hard, d.field, topics[d.topic]]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const searchbar = (
    <label className="search">
      <Search />
      <input
        type="search"
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder={t("Поиск по названию или цели|Search name or objective")}
      />
    </label>
  );
  function reset() {
    search("");
    scope(0);
    setPath(-1);
    variantSet(-1);
    filter(0);
    rank(0);
    limit(0);
    match(false);
    setEquipmentFits(false);
    openFolder("");
  }
  function inspect(d: Drill) {
    pick(d);
    play(false);
    framePick(0);
    setSpatial(false);
    show("view");
  }
  function card(d: Drill) {
    const liked = data.favorites.includes(d.id);
    const last = lastUsed(data.log, d.id, p.team);
    const used = p.blocks.some((b) => b.exercise?.id === d.id);
    return (
      <article className="card" key={d.id}>
        <button className="view" onClick={() => inspect(d)}>
          <Field d={d} close />
          <div className="caption">
            <div className="eyebrow">
              {t(topics[d.topic])} · U{d.age}+ {d.frames.length > 1 && <Play />}
            </div>
            <h3>{t(d.name)}</h3>
            <small className="pitchInfo">
              {d.field} {t("м|m")} · {t(levels[d.level])}
            </small>
            <span className="meta">
              <Users />
              {d.size} <Clock3 />
              {d.min} {min}
            </span>
            {(p.stock || equipmentFits) && <DrillEquipment d={d} p={p} t={t} />}
            {last.any && (
              <small>
                {p.team.trim()
                  ? p.team.trim() +
                    " · " +
                    (last.team || t("не проводили|not used yet")) +
                    (last.any !== last.team
                      ? " · " + t("все группы|all groups") + " " + last.any
                      : "")
                  : t("Проведено|Last used") + " · " + last.any}
              </small>
            )}
          </div>
        </button>
        <button
          className="like"
          aria-label={t("Избранное|Favorite")}
          onClick={() =>
            commit({
              favorites: liked
                ? data.favorites.filter((f) => f !== d.id)
                : [...data.favorites, d.id],
            })
          }
        >
          <Heart
            fill={liked ? "#ff6b4a" : "none"}
            stroke={liked ? "#ff6b4a" : "currentColor"}
          />
        </button>
        <button
          className={used ? "plus used" : "plus"}
          aria-label={t("Добавить|Add")}
          title={used ? t("Уже в плане|Already in plan") : undefined}
          onClick={() => add(d)}
        >
          {used ? <Check /> : <Plus />}
        </button>
      </article>
    );
  }
  function catalog() {
    const wanted = query.trim().toLowerCase();
    const shown = labs.filter(([, ...words]) =>
      words.join(" ").toLowerCase().includes(wanted),
    );
    if (mode === 8) return <RondoLab t={t} back={reset} />;
    if (mode === 7)
      return (
        <DuelLab
          t={t}
          back={reset}
          edit={draw}
          add={(d) => add({ ...d, id: uid() })}
          save={(d) => {
            if (commit({ own: [{ ...d, id: uid() }, ...data.own] })) {
              reset();
              scope(1);
            }
          }}
        />
      );
    return (
      <>
        <div className="hero">
          {searchbar}
          <div className="themePick">
            {topics.map((s, i) => (
              <button
                key={i}
                className={topic === i ? "selected" : ""}
                aria-pressed={topic === i}
                onClick={() => filter(i)}
              >
                <span aria-hidden="true">
                  <Field d={scenes[i]} close numbered={false} />
                </span>
                {t(s)}
              </button>
            ))}
          </div>
        </div>
        <div className="starts">
          {!p.blocks.length && !query && (
            <button className="quick" onClick={() => show("compose")}>
              <Sparkles />
              <span>
                <b>{t("План за минуту|Plan in a minute")}</b>
                {t(
                  "Возраст, состав, время и тема. Остальное подберём.|Age, squad, time and theme. We pick the rest.",
                )}
              </span>
              <ChevronRight />
            </button>
          )}
          {!mode && !folder && shown.length > 0 && (
            <div className="labs">
              {shown.map(([target, name, about]) => (
                <button
                  key={target}
                  aria-label={t(name)}
                  title={t(about)}
                  onClick={() => scope(target)}
                >
                  <Play />
                  <span>
                    <b>{t(name)}</b>
                    {t(about)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="tools">
          <div className="switch">
            {[
              "Все|All",
              "Мои|Mine",
              "Избранное|Favorites",
              "Практикум|Practice lab",
              "Академия|Academy",
              "Малыши U5–U7|U5–U7",
              "Из конспектов|From sessions",
            ].map((s, i) => (
              <button
                key={i}
                className={mode === i ? "active" : ""}
                onClick={() => scope(i)}
              >
                {t(s)}
              </button>
            ))}
            {pilot.length > 0 && (
              <button className={mode === 9 ? "active" : ""} onClick={() => scope(9)}>
                {t("На проверке U7–U13|Review U7–U13")}
              </button>
            )}
          </div>
        </div>
        <FolderBar
          current={folder}
          open={(id) => {
            reset();
            openFolder(id);
          }}
          {...{ data, list, t, commit, undoable }}
        />
        {mode === 3 && (
          <article className="row">
            <div className="tools">
              <button onClick={() => setPath(-1)}>
                {t("Все темы|All themes")}
              </button>
              {pathways.map((v, i) => (
                <button
                  key={v.title}
                  className={i === path ? "active" : ""}
                  onClick={() => setPath(i)}
                >
                  {t(v.title)}
                </button>
              ))}
            </div>
            {path >= 0 && <p>{t(pathways[path].check)}</p>}
          </article>
        )}
        {mode === 3 && (
          <p>
            {t(
              "FC KickStart · v1 · Для личного использования. Откройте упражнение, чтобы увидеть вопрос игроку и варианты сложности.|FC KickStart · v1 · Personal use. Open a drill for coaching questions and progressions.",
            )}
          </p>
        )}
        {mode === 6 && (
          <p>
            {t(
              "Адаптации по мотивам занятий. Откройте карточку для показа в 2D или 3D. «Мой вариант» создаст редактируемую копию.|Adapted session examples. Open a card to watch in 2D or 3D. Adapt creates an editable copy.",
            )}
          </p>
        )}
        {mode === 4 && (
          <section className="academy">
            <b>Touchline · 01</b>
            <h2>
              {t("25 упражнений · 200 вариантов|25 exercises · 200 variations")}
            </h2>
            <label>
              {t("Условие игры|Game constraint")}{" "}
              <select
                value={variant}
                onChange={(e) => variantSet(+e.target.value)}
              >
                <option value="-1">{t("Все варианты|All variations")}</option>
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i} value={i}>
                    {t(academy[i * 25].name).split(" · ")[1]}
                  </option>
                ))}
              </select>
            </label>
          </section>
        )}
        <div className={sifting ? "tools filters open" : "tools filters"}>
          <button
            className={level || duration || fits || equipmentFits ? "sift on" : "sift"}
            aria-expanded={sifting}
            onClick={() => sift(!sifting)}
          >
            <SlidersHorizontal />
            {t("Фильтры|Filters")}
          </button>
          <select
            aria-label="Level"
            value={level}
            onChange={(e) => rank(+e.target.value)}
          >
            {levels.map((l, i) => (
              <option key={i} value={i}>
                {t(l)}
              </option>
            ))}
          </select>
          <select
            aria-label="Time"
            value={duration}
            onChange={(e) => limit(+e.target.value)}
          >
            {[0, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n
                  ? t("До |Up to ") + n + " " + min
                  : t("Любое время|Any time")}
              </option>
            ))}
          </select>
          <label className={fits ? "on" : ""}>
            <input
              type="checkbox"
              checked={fits}
              onChange={(e) => match(e.target.checked)}
            />
            {t("Под мой состав|Fits squad")}
          </label>
          <label className={equipmentFits ? "on" : ""}>
            <input type="checkbox" checked={equipmentFits} onChange={e => setEquipmentFits(e.target.checked)} />
            {t("По заданному запасу|Use entered equipment")}
          </label>
          <small>
            {found.length} {t("упр.|drills")}
          </small>
          <button aria-pressed={compact} onClick={() => density(!compact)}>
            {t(compact ? "Крупные карточки|Large cards" : "Компактно|Compact")}
          </button>
        </div>
        {equipmentFits && <small>{t("Учитываем запас из плана. Пустые поля — запас неизвестен, не ноль.|Uses equipment from your plan. Blank fields mean unknown, not zero.")}</small>}
        <div className={compact ? "cards dense" : "cards"}>
          {found.slice(0, visible).map(card)}
        </div>
        {found.length > visible && (
          <button className="more" onClick={() => more(visible + 24)}>
            {t("Показать ещё|Show more")} ·{" "}
            {Math.min(24, found.length - visible)}
          </button>
        )}
        {!found.length && (
          <div className="empty">
            <Search />
            <h3>{t("Нет совпадений|No results")}</h3>
            <p>
              {t(
                "Снимите часть фильтров или нарисуйте своё упражнение.|Clear some filters or draw your own drill.",
              )}
            </p>
            <button onClick={reset}>{t("Все упражнения|All drills")}</button>
          </div>
        )}
      </>
    );
  }
  const teams = data.teams ?? [],
    squadOf = (q: Plan) => planTeam(data, q);
  const logged = modal === "log" ? squadOf(record) : undefined,
    rolled = logged?.players.length ? logged : undefined;
  function rail() {
    let start = 0;
    return (
      <aside>
        <div className="flex">
          <h2>{t("План занятия|Session plan")}</h2>
          {!!p.blocks.length && (
            <button
              className="shareButton"
              aria-label={t("Поделиться|Share")}
              onClick={() => share(p)}
            >
              <Share2 />
            </button>
          )}
          <button onClick={() => open(empty())}>
            <Plus />
            {t("Новый|New")}
          </button>
        </div>
        <input
          aria-label="Title"
          placeholder={t("Название тренировки|Session title")}
          value={p.title}
          onChange={(e) => draft({ title: e.target.value })}
        />
        <button
          type="button"
          className="settings"
          aria-expanded={settings || !p.blocks.length}
          onClick={() => setSettings(!settings)}
        >
          <SlidersHorizontal />
          <span>
            {[
              p.team || "U" + p.age,
              p.players + " " + t("игр.|players"),
              p.time + " " + min,
              p.date && p.date.split("-").reverse().slice(0, 2).join("."),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <ChevronDown />
        </button>
        <div
          className={settings || !p.blocks.length ? "params open" : "params"}
        >
          <input
            aria-label="Objective"
            placeholder={t("Чему учимся сегодня?|What are we learning?")}
            value={p.goal}
            onChange={(e) => draft({ goal: e.target.value })}
          />
          <div className="pair">
            <input
              aria-label="Team"
              placeholder={t("Группа|Team")}
              value={squadOf(p)?.name ?? p.team}
              readOnly={!!(p.teamId || p.attendance)}
              onChange={(e) => draft({ team: e.target.value })}
            />
            <input
              type="date"
              aria-label="Date"
              value={p.date}
              onChange={(e) => draft({ date: e.target.value })}
            />
          </div>
          <details>
            <summary>{t("Клуб и тренеры|Club and staff")}</summary>
            {(["club", "coach", "assistant"] as const).map((k, i) => (
              <label key={k}>
                {t(
                  [
                    "Название клуба|Club name",
                    "Главный тренер|Head coach",
                    "Тренер|Coach",
                  ][i],
                )}
                <input
                  maxLength={70}
                  value={p[k] ?? ""}
                  onChange={(e) => draft({ [k]: e.target.value })}
                />
              </label>
            ))}
          </details>
          <div className="three">
            {(["age", "players", "time"] as const).map((k, i) => (
              <label key={k}>
                {t(["Возраст|Age", "Игроков|Players", "Минут|Minutes"][i])}
                <Numeric
                  n={p[k]}
                  max={[100, 100, 360][i]}
                  change={(n) => draft({ [k]: n })}
                />
              </label>
            ))}
          </div>
        </div>
        <TeamPicker
          teams={teams}
          p={p}
          t={t}
          team={squadOf(p)}
          unavailable={unavailableTeam(data, p)}
          choose={(g) => draft(selectTeam(p, g))}
          roll={() => show("roll")}
          manage={() => navigate(8)}
        />
        <div className="flex">
          <b>
            {actual} / {p.time} {min}
          </b>
          <small className={actual > p.time ? "warn" : ""}>
            {actual === p.time
              ? "✓"
              : (actual > p.time ? t("Сверх|Over") : t("Осталось|Left")) +
                " " +
                Math.abs(p.time - actual) +
                " " +
                min}
          </small>
        </div>
        <div
          className={actual > p.time ? "load over" : "load"}
          aria-hidden="true"
        >
          {p.blocks.map((b, i) => (
            <i
              key={i}
              className={b.exercise ? "" : "rest"}
              style={{ width: (100 * b.min) / Math.max(actual, p.time) + "%" }}
            />
          ))}
        </div>
        {!p.blocks.length && (
          <div className="empty">
            <ClipboardList />
            <h3>{t("Первый блок|First block")}</h3>
            <p>
              {t(
                "Нажмите + на упражнении или откройте готовое занятие.|Tap + on a drill or open a template.",
              )}
            </p>
            <button className="lime" onClick={() => show("compose")}>
              <Sparkles />
              {t("Собрать за минуту|Build in a minute")}
            </button>
            <button onClick={() => open(template(1, 1, t))}>
              {t("Пример на 60 минут|60 min example")} →
            </button>
          </div>
        )}
        {p.blocks.map((b, i) => {
          const d = b.exercise,
            from = start;
          start += b.min;
          const update = (patch: Partial<typeof b>) =>
            draft({
              blocks: p.blocks.map((x, j) =>
                i === j ? { ...x, ...patch } : x,
              ),
            });
          const shift = (delta: number) => {
            const blocks = p.blocks.slice();
            blocks.splice(i + delta, 0, ...blocks.splice(i, 1));
            draft({ blocks });
          };
          return (
            <div className="block" key={i}>
              <div className="blockHead">
                {d ? (
                  <Field d={d} frame={d.frames[d.cover ?? 0]} close="tiny" />
                ) : (
                  <span className="pause">
                    <Clock3 />
                  </span>
                )}
                <div>
                  <small>
                    {from}–{start} {min}
                  </small>
                  <b>
                    {i + 1}.{" "}
                    {d ? t(d.name) : b.phase || t("Свой блок|Custom block")}
                  </b>
                </div>
                <button
                  aria-label="Remove"
                  onClick={() =>
                    undoable(
                      {
                        draft: {
                          ...p,
                          blocks: p.blocks.filter((_, j) => j !== i),
                        },
                      },
                      t("Блок убран|Block removed"),
                    )
                  }
                >
                  <X />
                </button>
              </div>
              <div className="blockTools">
                <div className="stepper">
                  <button
                    aria-label={t("Меньше минут|Fewer minutes")}
                    disabled={b.min <= 1}
                    onClick={() => update({ min: b.min - 1 })}
                  >
                    <Minus />
                  </button>
                  <Numeric
                    n={b.min}
                    max={180}
                    change={(min) => update({ min })}
                  />
                  <button
                    aria-label={t("Больше минут|More minutes")}
                    disabled={b.min >= 180}
                    onClick={() => update({ min: b.min + 1 })}
                  >
                    <Plus />
                  </button>
                </div>
                {d && (
                  <button
                    aria-label="Edit"
                    onClick={() => draw({ ...d, min: b.min }, i)}
                  >
                    <Pencil />
                  </button>
                )}
                <button disabled={!i} aria-label="Up" onClick={() => shift(-1)}>
                  <ArrowUp />
                </button>
                <button
                  disabled={i === p.blocks.length - 1}
                  aria-label="Down"
                  onClick={() => shift(1)}
                >
                  <ArrowDown />
                </button>
              </div>
              {d && warning(d, p) && (
                <small className="warn">{warning(d, p)}</small>
              )}
              <input
                aria-label={t("Этап занятия|Session phase")}
                placeholder={t("Этап, например разминка|Phase, e.g. warm-up")}
                value={b.phase ?? ""}
                onChange={(e) => update({ phase: e.target.value })}
              />
              <textarea
                rows={1}
                value={b.note}
                placeholder={t("Заметки и роли|Notes and roles")}
                onChange={(e) => update({ note: e.target.value })}
              />
            </div>
          );
        })}
        <button
          onClick={() => draft({ blocks: [...p.blocks, { note: "", min: 3 }] })}
        >
          <Plus />
          {t("Свой блок или пауза|Custom block or break")}
        </button>
        {kit(p)}
        <details>
          <summary>{t("Инвентарь в наличии|Kit on hand")}</summary>
          <StockFields
            stock={p.stock}
            change={(stock) => draft({ stock })}
            t={t}
          />
        </details>
        {!!p.blocks.length && (
          <button onClick={() => show("compose")}>
            <Sparkles />
            {t("Собрать другой план за минуту|Build another plan in a minute")}
          </button>
        )}
        <button disabled={!p.blocks.length} onClick={() => show("adapt")}>
          <Shuffle />
          {t("Адаптировать под состав и время|Adapt to squad and time")}
        </button>
        <button
          disabled={!p.blocks.length || !p.title.trim()}
          onClick={() => logForm(p)}
        >
          <Check />
          {t("Записать в журнал|Log session")}
        </button>
        <small>
          {t(
            fault
              ? "Не сохранено|Not saved"
              : "Черновик · на этом устройстве|Draft · on this device",
          )}
        </small>
        <Workshop {...{ p, t, data, commit, draft, open, layout, setLayout }} />
        <div className="railActions">
          <button
            className="lime"
            disabled={!live && !p.blocks.length}
            onClick={() => {
              unlockSound();
              if (!live) run(begin(p, Date.now()));
              show("live");
            }}
          >
            <Play />
            {live ? t("Вернуться|Return") : t("Начать|Start")}
          </button>
          <button onClick={save} className="dark">
            {t("Сохранить|Save")}
          </button>
          <button
            disabled={!p.blocks.some((b) => b.exercise)}
            aria-label={t("Показать в 3D|Show in 3D")}
            className="in3d"
            onClick={() => show("cine")}
          >
            <Box />
            3D
          </button>
          <button
            disabled={!p.blocks.length}
            onClick={() => {
              report(false);
              preview(p);
              show("print");
            }}
          >
            <Printer />
            {t("Конспект|Outline")}
          </button>
        </div>
      </aside>
    );
  }
  function plans() {
    const history = page === 3;
    const term = query.trim().toLowerCase();
    const records = (
      history
        ? data.log
        : page === 2
          ? [...data.plans, ...data.log]
          : data.plans
    )
      .filter(
        (q) =>
          (page !== 2 || q.date === date) &&
          [
            q.team,
            q.title,
            q.date,
            q.goal,
            q.review,
            ...q.blocks.map((b) => b.exercise?.name || b.note),
          ]
            .join(" ")
            .toLowerCase()
            .includes(term),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    const shift = (n: number) => {
      const v = new Date(date + "T12:00Z");
      v.setUTCDate(v.getUTCDate() + n);
      return v.toISOString().slice(0, 10);
    };
    return (
      <>
        {page === 2 ? (
          <>
            <Month {...{ date, day, data, t }} />{" "}
            <div className="tools dayTools">
              <button aria-label="Previous" onClick={() => day(shift(-7))}>
                <ChevronLeft />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => day(e.target.value || today())}
              />
              <button aria-label="Next" onClick={() => day(shift(7))}>
                <ChevronRight />
              </button>
              <button onClick={() => day(today())}>{t("Сегодня|Today")}</button>
              <button
                className="lime"
                onClick={() => open({ ...empty(), date })}
              >
                <Plus />
                {t("Запланировать|Schedule")}
              </button>
            </div>
            <div className="week">
              {Array.from({ length: 7 }, (_, i) => {
                const v = shift(i - ((new Date(date).getUTCDay() + 6) % 7));
                return (
                  <button
                    key={v}
                    className={date === v ? "active" : ""}
                    onClick={() => day(v)}
                  >
                    {new Date(v).toLocaleDateString(en ? "en" : "ru", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
                    <b>{v.slice(-2)}</b>
                    <small className="dots">
                      {data.plans
                        .filter((q) => q.date === v)
                        .slice(0, 3)
                        .map((q) => (
                          <i key={q.id} title={t("План|Planned")} />
                        ))}
                      {data.log
                        .filter((q) => q.date === v)
                        .slice(0, 3)
                        .map((q) => (
                          <i
                            key={q.id}
                            className="done"
                            title={t("Проведено|Completed")}
                          />
                        ))}
                    </small>
                  </button>
                );
              })}
            </div>
            <Microcycle {...{ date, data, list, t, commit, open }} />
            <small className="dots legend">
              <i /> {t("план|planned")} <i className="done" />{" "}
              {t("проведено|completed")}
            </small>
          </>
        ) : (
          searchbar
        )}
        {!records.length && (
          <div className="empty">
            {history ? <NotebookPen /> : <ClipboardList />}
            <h3>
              {term
                ? t("Ничего не найдено|Nothing found")
                : history
                  ? t("Журнал пока пуст|No sessions logged yet")
                  : page === 2
                    ? t("В этот день занятий нет|No sessions this day")
                    : t("Планов пока нет|No plans yet")}
            </h3>
            {!term && (
              <p>
                {history
                  ? t(
                      "Проведите занятие и нажмите «Записать в журнал» в плане. Здесь появятся факт и ваши выводы.|Run a session, then tap Log session in the plan. Actual minutes and notes appear here.",
                    )
                  : page === 2
                    ? t(
                        "Нажмите «Запланировать» или добавьте готовый цикл в «Методике».|Tap Schedule or add a ready cycle from Guides.",
                      )
                    : t(
                        "Соберите занятие из упражнений и сохраните его или возьмите готовое в «Методике».|Build a session from drills and save it, or start from Guides.",
                      )}
              </p>
            )}
            {!term && page === 1 && (
              <div className="tools">
                <button className="dark" onClick={() => navigate(0)}>
                  {t("К упражнениям|Browse drills")}
                </button>
                <button onClick={() => navigate(4)}>
                  {t("Готовые занятия|Ready sessions")}
                </button>
              </div>
            )}
          </div>
        )}
        {records.map((q) => {
          const done = data.log.includes(q);
          return (
            <article className="row" key={q.id}>
              <small>
                {done ? t("Проведено|Completed") : t("План|Plan")} ·{" "}
                {q.date || t("Без даты|Undated")} · {q.team && q.team + " · "}
                {total(q)} {min}
                {q.attendance &&
                  " · " +
                    t("пришли|present") +
                    " " +
                    q.attendance.here.length +
                    " " +
                    t("из|of") +
                    " " +
                    q.attendance.of +
                    (q.attendance.guests ? " + " + q.attendance.guests : "")}
              </small>
              <h2>
                <button
                  className="planLink"
                  onClick={() => {
                    report(done);
                    preview(q);
                    show("print");
                  }}
                >
                  {q.title}
                </button>
              </h2>
              <p>{q.goal}</p>
              {q.blocks.some((b) => b.exercise) && (
                <div className="planThumbs">
                  {q.blocks.flatMap((b, i) =>
                    b.exercise
                      ? [
                          <button
                            key={i}
                            onClick={() => {
                              report(done);
                              preview(q);
                              show("print");
                            }}
                          >
                            <Field
                              d={b.exercise}
                              frame={b.exercise.frames[b.exercise.cover ?? 0]}
                            />
                            <span>
                              {b.min} {min} · {t(b.exercise.name)}
                            </span>
                          </button>,
                        ]
                      : [],
                  )}
                </div>
              )}
              <details>
                <summary>
                  {t("Упражнения|Exercises")} · {q.blocks.length}
                </summary>
                {q.blocks.map((b, i) => (
                  <p key={i}>
                    {b.min} {min}　{b.exercise ? t(b.exercise.name) : b.note}
                  </p>
                ))}
              </details>
              {q.review && <p>{q.review}</p>}
              <div className="tools rowTools">
                {!done && (
                  <>
                    <button className="dark" onClick={() => open(q)}>
                      {t("Открыть|Open")}
                    </button>
                    <button onClick={() => logForm(q)}>
                      {t("Проведено|Log")}
                    </button>
                  </>
                )}
                <button
                  onClick={() =>
                    open({
                      ...q,
                      id: uid(),
                      date: "",
                      review: "",
                      attendance: undefined,
                      title: q.title + t(" · копия| · copy"),
                    })
                  }
                >
                  <Copy />
                  {t("Повторить|Reuse")}
                </button>
                <button
                  onClick={() => {
                    report(done);
                    preview(q);
                    show("print");
                  }}
                >
                  <Printer />
                  {t("Конспект|Outline")}
                </button>
                <button
                  aria-label={t("Поделиться|Share")}
                  onClick={() => share(q)}
                >
                  <Share2 />
                </button>
                <button
                  aria-label="Delete"
                  onClick={async () => {
                    if (
                      await ask(
                        t,
                        "Удалить эту запись?|Delete entry?",
                        "Удалить|Delete",
                        true,
                      )
                    )
                      commit(
                        done
                          ? { log: data.log.filter((v) => v !== q) }
                          : { plans: data.plans.filter((v) => v !== q) },
                      );
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          );
        })}
      </>
    );
  }
  const [span, setSpan] = useState(1),
    [squad, setSquad] = useState(""),
    [week, weekIndex] = useState([0, 4, 0]),
    [startDate, startOn] = useState(today);
  const [personalIndex, loadIndex] = useState<RecordIndex>([]);
  function guides() {
    return (
      <>
        <MethodPlanner
          inspect={inspect}
          teams={teams}
          records={personalIndex}
          load={loadIndex}
          t={t}
          draft={p}
          log={data.log}
          open={open}
        />
        <p>
          {t(
            "Примеры по мотивам курса KickStart. Выберите этап недели и адаптируйте план под площадку и группу. Перед началом проверьте ворота, покрытие и безопасные расстояния.|Examples inspired by the KickStart course. Adapt each session to your group. Check goals, surface and clearances before starting.",
          )}
        </p>
        <article className="row">
          <h2>{t("Готовые занятия · KickStart|KickStart sessions")}</h2>
          <p>
            {t(
              "Адаптации шести конспектов. Проверьте состав, размеры поля и замены. Минуты U10 выбраны внутри указанных диапазонов.|Six adapted sessions. Check squad size, dimensions and rotations. U10 timings use values within the original ranges.",
            )}
          </p>
          {sessions.map((s, i) => (
            <div className="sessionPick" key={s.ref}>
              <div>
                <small>
                  {i < 4 ? "U9–12 · " : ""}
                  {s.ref} · {s.mins.reduce((a, b) => a + b, 0)} {min}
                </small>
                <h3>{t(s.title)}</h3>
              </div>
              <button
                onClick={() => {
                  setLayout(i < 4 ? 3 : 4);
                  report(false);
                  preview({
                    ...sample(i, t),
                    date: i < 4 ? "2026-12-" + s.ref.slice(0, 2) : "",
                  });
                  show("print");
                }}
              >
                {t("Просмотр|Preview")}
              </button>
              <button
                className="dark"
                onClick={() => {
                  open(sample(i, t));
                  setLayout(i < 4 ? 3 : 4);
                }}
              >
                {t("В план|Use")}
              </button>
            </div>
          ))}
        </article>
        <div className="tools">
          <label>
            {t("Группа для цикла|Cycle team")}
            <input
              value={squad}
              placeholder="U10"
              onChange={(e) => setSquad(e.target.value)}
            />
          </label>
          <label>
            {t("Недель подряд|Consecutive weeks")}
            <select value={span} onChange={(e) => setSpan(+e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
        </div>
        {paths.map(([age, title, ...steps], i) => (
          <article key={age} className="row">
            <b className="eyebrow">
              {age}　·　12 {t("недель|weeks")}
            </b>
            <h2>{t(title)}</h2>
            <div className="tools">
              {steps.slice(0, 3).map((s, j) => (
                <b key={j}>
                  {j + 1}. {t(s)}
                </b>
              ))}
            </div>
            <p>{t(steps[3])}</p>
            <div className="pair">
              <label>
                {t("Неделя цикла|Cycle week")}
                <select
                  value={week[i]}
                  onChange={(e) =>
                    weekIndex(
                      week.map((v, k) => (i === k ? +e.target.value : v)),
                    )
                  }
                >
                  {weeks[i].map((v, k) => (
                    <option key={k} value={k}>
                      {k + 1} · {t(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Первое занятие|First session")}
                <input
                  type="date"
                  value={startDate}
                  max="9999-12-26"
                  onChange={(e) => startOn(e.target.value)}
                />
              </label>
            </div>
            <button
              className="dark"
              disabled={!startDate || startDate > "9999-12-26"}
              onClick={async () => {
                let plans: Plan[];
                try {
                  plans = cycle(
                    i,
                    week[i],
                    startDate,
                    squad.trim() || age,
                    span,
                    t,
                  );
                } catch {
                  return say(
                    t(
                      "Выберите недели в пределах цикла и проверьте дату|Check dates and keep within the 12-week cycle",
                    ),
                  );
                }
                const clash = plans.find((a) =>
                  data.plans.some(
                    (v) => v.team === a.team && v.date === a.date,
                  ),
                );
                if (clash)
                  return say(
                    t(
                      "У группы уже есть план на |Group already scheduled on ",
                    ) + clash.date,
                  );
                if (
                  !(await ask(
                    t,
                    t("Добавить занятия для |Add sessions for ") +
                      plans[0].team.replaceAll("|", "/") +
                      "? " +
                      plans.map((a) => a.date).join(", "),
                    "Добавить|Add",
                  ))
                )
                  return;
                if (commit({ plans: [...plans, ...data.plans] })) {
                  day(startDate);
                  navigate(2);
                }
              }}
            >
              {span === 1
                ? t("В календарь · 3 занятия|Schedule 3 sessions")
                : t("В календарь|Schedule") + " · " + span * 3}
            </button>
            <small>{t("Общие шаблоны этапа|General stage templates")}</small>
            <div className="tools">
              {phases.map((s, j) => (
                <button key={j} onClick={() => open(template(i, j, t))}>
                  {t(s)} · {!i && j < 2 ? 45 : 60} {min}
                </button>
              ))}
            </div>
          </article>
        ))}
        <article className="row">
          <h2>{t("Как менять сопротивление|Changing pressure")}</h2>
          <p>
            {t(
              "Сначала защитник обозначает сторону, затем действует в коридоре. Разрешите отбор по сигналу, потом свободный отбор. В конце уберите подсказки и проверьте действие в игре. Меняйте одно условие за серию.|First show a side, then limit the defender to a channel. Allow tackles on signal, then live defending. Finish with unprompted play. Change one condition at a time.",
            )}
          </p>
        </article>
      </>
    );
  }
  function backup() {
    return (
      <>
        <article className="row">
          <h2>{t("Резервная копия|Backup")}</h2>
          <p>
            {t(
              "Хранение в этом браузере. Файл включает планы, черновик, упражнения и журнал. Храните его в безопасном месте.|Saved in this browser. The file includes plans, draft, drills and history. Store it safely.",
            )}
          </p>
          <button onClick={() => download(data)} className="dark">
            <Database />
            {t("Скачать JSON|Download JSON")}
          </button>
          <label>
            {t("Открыть копию|Open backup")}
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                offer(undefined);
                try {
                  offer(validate(JSON.parse(await file.text())));
                } catch {
                  say(
                    t(
                      "Повреждённая копия. Данные сохранены.|Invalid backup. No changes made.",
                    ),
                  );
                }
              }}
            />
          </label>
          {pending && (
            <div>
              <p>
                {pending.own.length} {t("упр.|drills")} · {pending.plans.length}{" "}
                {t("планов|plans")} · {pending.log.length}{" "}
                {t("занятий|sessions")}
              </p>
              <button disabled={fault} className="lime" onClick={restore}>
                {t("Заменить библиотеку|Replace library")}
              </button>
            </div>
          )}
        </article>
      </>
    );
  }
  const tabButton = (i: number, name: string) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={
          page === i && !planning && !menu ? "tabButton current" : "tabButton"
        }
        onClick={() => navigate(i)}
      >
        <Icon />
        {t(name)}
      </button>
    );
  };
  const title =
    modal === "view" && selected
      ? t(selected.name)
      : t(
          modal === "edit"
            ? "Тактическая доска|Tactical board"
            : modal === "compose"
              ? t("План за минуту|Plan in a minute")
              : modal === "roll"
                ? t("Кто пришёл|Who came") + " · " + p.team
                : modal === "shareDrill"
                  ? "Отправить схему|Send drawing"
                  : modal === "scheme" && scheme
                    ? scheme.name
                    : modal === "share"
                      ? t("Поделиться планом|Share plan")
                      : modal === "cine"
                        ? p.title || t("Тренировка|Session")
                        : modal === "shared"
                          ? shared?.title || t("Тренировка|Session")
                          : modal === "live"
                            ? live?.plan.title || t("Тренировка|Session")
                            : modal === "adapt"
                              ? "Адаптация занятия|Adapt session"
                              : modal === "log"
                                ? "Проведённое занятие|Completed session"
                                : isReport
                                  ? "Отчёт о занятии|Session report"
                                  : "План-конспект|Session outline",
        );
  return (
    <>
      <div className={planning ? "shell planning" : "shell"}>
        <nav>
          <strong>
            <i>
              <svg width="30" height="30" viewBox="0 0 32 32">
                <path
                  fill="currentColor"
                  d="M5 8H28L26 13H18L14 25H8L12 13H4ZM21 15H26L23 25H18Z"
                />
              </svg>
            </i>
            Touchline
          </strong>
          <div className={menu ? "tabs open" : "tabs"}>
            {order.map((i) => {
              /* The demo market is reachable only by those who used it. */
              if (i === 6 && !data.market?.length && !route.has("market"))
                return null;
              const Icon = icons[i];
              return (
                <button
                  key={i}
                  className={page === i ? "current" : ""}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  {t(tabs[i])}
                </button>
              );
            })}
          </div>
          <button onClick={() => lang(!en)}>
            <Languages />
            {en ? "Русский" : "English"}
          </button>
        </nav>
        <main>
          <div className="flex head">
            <h1>{t(tabs[page])}</h1>
            {page === 0 && (
              <button className="lime" onClick={() => draw()}>
                <Plus />
                {t("Нарисовать|Draw drill")}
              </button>
            )}
          </div>
          {page !== 5 && cloudStatus && (
            <button className="syncStatus" onClick={() => navigate(5)}>
              ☁ {t(cloudStatus)}
            </button>
          )}
          {fault && (
            <article role="alert">
              {t(
                "Нет надёжного доступа к хранилищу или другая вкладка изменила данные. Изменения не записаны. Скачайте черновик перед повтором.|Storage unavailable or changed elsewhere. Changes are unsaved. Download before retry.",
              )}{" "}
              <button onClick={() => download(data)}>JSON</button>
              <button onClick={() => location.reload()}>
                {t("Повторить|Retry")}
              </button>
            </article>
          )}
          {!initial && fault ? null : page === 0 ? (
            catalog()
          ) : page === 6 ? (
            <Market {...{ data, t, open, commit }} />
          ) : page === 8 ? (
            <Teams {...{ data, t, commit, undoable }} />
          ) : page === 7 ? (
            <Analysis
              data={data}
              t={t}
              commit={commit}
              toPlan={(block) => {
                if (commit({ draft: { ...p, blocks: [...p.blocks, block] } }))
                  say(t("Разбор добавлен в план|Review added to plan"));
              }}
              toBoard={(d) => draw(d)}
            />
          ) : page === 4 ? (
            guides()
          ) : page === 5 ? (
            backup()
          ) : (
            plans()
          )}
          <div hidden={page !== 5}>
            <Cloud
              reportCloud={reportCloud}
              data={data}
              t={t}
              restore={offerCloud}
              invalidateRestore={invalidateCloudOffer}
              apply={commit}
              blocked={!!modal || !!pending || fault}
            />
          </div>
        </main>
        {(!fault || initial) && rail()}
      </div>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <div className="mobile">
        {(
          [
            [0, "Упражнения|Drills"],
            [1, "Планы|Plans"],
          ] as const
        ).map(([i, name]) => tabButton(i, name))}
        <button
          className={planning ? "planTab current" : "planTab"}
          aria-label={
            t("Открыть план|Open plan") +
            " · " +
            actual +
            "/" +
            p.time +
            " " +
            min
          }
          onClick={showPlan}
        >
          <b>{actual}</b>
          <small>
            / {p.time} {min}
          </small>
        </button>
        {tabButton(2, "Календарь|Calendar")}
        <button
          className={
            menu || (!planning && page > 2) ? "tabButton current" : "tabButton"
          }
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Menu />
          {t("Ещё|More")}
        </button>
      </div>
      {newer && !toast && !modal && (
        <div role="status" className="toast">
          {t("Вышла новая версия|A new version is ready")}
          <button onClick={() => location.reload()}>
            {t("Обновить|Update")}
          </button>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
          {undo && undo.at === previous && (
            <button
              onClick={() => {
                commit(undo.back);
                offerUndo(undefined);
                say("");
              }}
            >
              {t("Отменить|Undo")}
            </button>
          )}
        </div>
      )}
      <dialog
        ref={popup}
        className={modal}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <header className="flex">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {modal === "edit" && (
          <Editor
            source={selected}
            t={t}
            save={(drawn, use) => {
              const d = {
                ...drawn,
                credit: derive(
                  selected && { ...selected, name: t(selected.name) },
                  drawn.name,
                  catalogue.some((c) => c.id === selected?.id),
                ),
              };
              const own = [d, ...data.own];
              if (use) add(d, { own }, slot);
              else commit({ own });
              close();
              reset();
              scope(1);
              navigate(0);
              if (use) showPlan();
            }}
          />
        )}
        {modal === "view" && selected && (
          <>
            <div className="switch">
              <button
                className={!spatial ? "active" : ""}
                onClick={() => setSpatial(false)}
              >
                2D
              </button>
              <button
                className={spatial ? "active" : ""}
                onClick={() => {
                  play(false);
                  setSpatial(true);
                }}
              >
                3D
              </button>
            </div>
            {spatial ? (
              <Replay key={selected.id} d={selected} t={t} />
            ) : animate ? (
              <Motion d={selected} />
            ) : (
              <Field d={selected} frame={selected.frames[frameIndex]} />
            )}
            {!spatial && selected.frames.length > 1 && (
              <div className="tools">
                <button onClick={() => play(!animate)}>
                  <Play />
                  {animate ? t("Стоп|Stop") : t("Анимация|Play")}
                </button>
                {selected.frames.map((_, i) => (
                  <button
                    key={i}
                    className={!animate && frameIndex === i ? "active" : ""}
                    onClick={() => {
                      framePick(i);
                      play(false);
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
            {selected.id.startsWith("fieldwork-") && (
              <small>
                {t("Адаптация · пример эпизода|Adaptation · example sequence")}
              </small>
            )}
            {detail(selected)}
            <FolderPicker
              key={selected.id}
              drill={selected.id}
              {...{ data, t, commit }}
            />
            {!locked(selected) && (
              <button onClick={() => show("shareDrill")}>
                <Share2 />
                {t("Отправить ссылкой|Send as a link")}
              </button>
            )}
            <Voice d={selected} t={t} en={en} />
            {!spatial && <Video d={selected} t={t} />}
            {selected.id.startsWith("academy-v1-") && (
              <section className="workshop">
                <b>{t("Изменить условие|Change constraint")}</b>
                <div className="tools">
                  {academy
                    .filter(
                      (a) => a.id.slice(0, -1) === selected.id.slice(0, -1),
                    )
                    .map((a) => (
                      <button
                        className={a.id === selected.id ? "active" : ""}
                        key={a.id}
                        onClick={() => {
                          pick(a);
                          framePick(0);
                          play(false);
                        }}
                      >
                        {t(a.name).split(" · ")[1]}
                      </button>
                    ))}
                </div>
              </section>
            )}
            {methods.some((m) => m.id === selected.id) && (
              <small>
                {t("Встречается в занятиях|Used in sessions")} ·{" "}
                {sessions
                  .filter((s) => s.ids.includes(selected.id.slice(7)))
                  .map((s) => s.ref)
                  .join(", ")}
              </small>
            )}
            <div className="pair actions">
              {!locked(selected) && (
                <button onClick={() => draw(selected)}>
                  <Pencil />
                  {selected.duel
                    ? t("Копия для доски|Board copy")
                    : t("Мой вариант|Adapt")}
                </button>
              )}
              <button
                className="lime"
                onClick={() => {
                  add({ ...selected, cover: frameIndex });
                  close();
                }}
              >
                <Plus />
                {t("В план|Add to plan")}
              </button>
            </div>
          </>
        )}
        {modal === "adapt" && (
          <Adapt
            p={p}
            list={list}
            t={t}
            apply={(q) => {
              const keep = p.title.trim() && p.blocks.length;
              if (
                commit({
                  plans: keep
                    ? [p, ...data.plans.filter((a) => a.id !== p.id)]
                    : data.plans,
                  draft: q,
                })
              ) {
                close();
                say(
                  keep
                    ? t(
                        "Копия в черновике, оригинал в «Моих планах»|Copy in draft, original in Plans",
                      )
                    : t("Копия в черновике|Copy in draft"),
                );
              }
            }}
          />
        )}
        {modal === "compose" && (
          <Compose
            from={p}
            list={[...data.own, ...library, ...academy, ...fieldwork, ...pilot]}
            log={data.log}
            t={t}
            apply={async (q) => {
              if (await open(q)) close();
            }}
          />
        )}
        {modal === "roll" && squadOf(p) && (
          <Roll
            team={squadOf(p)!}
            p={p}
            list={[...data.own, ...library, ...academy, ...fieldwork, ...pilot]}
            t={t}
            apply={(q) => {
              close();
              undoable(
                { draft: q },
                t("Состав отмечен|Squad marked") +
                  " · " +
                  present(q.attendance!),
              );
            }}
          />
        )}
        {modal === "share" && sending && (
          <ShareLink
            p={sending}
            author={data.author ?? ""}
            publish={(author, credit) => {
              const put = (q: Plan) =>
                q.id === sending.id ? { ...q, credit } : q;
              commit({
                author,
                draft: put(p),
                plans: data.plans.map(put),
              });
            }}
            {...{ catalogue, en, t }}
          />
        )}
        {modal === "shareDrill" && selected && (
          <ShareDrill
            d={selected}
            author={data.author ?? ""}
            publish={(d) =>
              commit({
                author: d.credit!.author,
                own: data.own.map((o) =>
                  o.id === d.id ? { ...o, credit: d.credit } : o,
                ),
              })
            }
            {...{ catalogue, en, t }}
          />
        )}
        {modal === "scheme" && scheme && (
          <SharedDrill
            d={scheme}
            t={t}
            take={() => {
              if (!commit({ own: [{ ...scheme, id: uid() }, ...data.own] }))
                return;
              close();
              reset();
              scope(1);
              navigate(0);
              say(t("Схема в «Моих»|Saved to Mine"));
            }}
          />
        )}
        {modal === "cine" && <Show plan={p} t={t} />}
        {modal === "shared" && shared && (
          <Shared
            p={shared}
            t={t}
            take={() => {
              if (
                !commit({
                  plans: [
                    { ...shared, id: uid(), credit: taken(shared.credit) },
                    ...data.plans,
                  ],
                })
              )
                return;
              close();
              navigate(1);
              say(t("План в «Моих планах»|Saved to Plans"));
            }}
          />
        )}
        {modal === "live" && live && (
          <Session
            live={live}
            change={run}
            t={t}
            finish={() => {
              const now = Date.now();
              run(pause(live, now));
              logForm(live.plan);
              minutes(liveMinutes(live, now));
            }}
            discard={() => {
              close();
              run(undefined);
            }}
          />
        )}
        {modal === "log" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!times.some(Boolean) || !record.team.trim()) return;
              /* Marks belong to one team; drop them if the team was changed. */
              const marks =
                rolled && record.attendance
                  ? rollFor(rolled, record)
                  : undefined;
              const entry = {
                ...record,
                attendance: marks,
                teamId: record.attendance?.team ?? record.teamId ?? logged?.id,
                team: logged?.name ?? record.team,
                players: marks
                  ? Math.min(100, Math.max(1, present(marks)))
                  : record.players,
              };
              if (!commit({ log: [completed(entry, times), ...data.log] }))
                return;
              if (live?.plan.id === record.id) run(undefined);
              close();
              navigate(3);
            }}
          >
            <h3>{record.title}</h3>
            <label>
              {t("Группа|Group")}
              <input
                required
                readOnly={!!(record.teamId || record.attendance)}
                value={logged?.name ?? record.team}
                onChange={(e) => log({ ...record, team: e.target.value, teamId: undefined, attendance: undefined })}
              />
            </label>
            {unavailableTeam(data, record) && <p role="status">{t("Группа недоступна. Без нового выбора сохранится прежняя группа.|Team unavailable. Keep the original team or select another.")}</p>}
            {teams.length > 0 && <select aria-label={t("Выбрать группу|Select team")}
              value={logged?.id ?? ""}
              onChange={e => {
                const g = teams.find(x => x.id === e.target.value);
                if (g) log(selectTeam(record, g));
              }}>
              <option disabled value="">{t("Выбрать группу|Select team")}</option>
              {teams.map(g => <option value={g.id} key={g.id}>{g.name}</option>)}
            </select>}
            <input
              required
              type="date"
              max={today()}
              value={record.date}
              onChange={(e) => log({ ...record, date: e.target.value })}
            />
            {rolled && (
              <details open={!!record.attendance}>
                <summary
                  onClick={() => {
                    if (!record.attendance)
                      log({ ...record, attendance: rollFor(rolled, record) });
                  }}
                >
                  {t("Кто был|Attendance")}
                  {record.attendance ? " · " + present(record.attendance) : ""}
                </summary>
                {record.attendance && (
                  <RollCall
                    team={rolled}
                    value={rollFor(rolled, record)}
                    change={(attendance) => log({ ...record, attendance })}
                    t={t}
                  />
                )}
              </details>
            )}
            <p>
              {t(
                "Фактические минуты. 0 исключает блок.|Actual minutes. Enter 0 to skip.",
              )}
            </p>
            {record.blocks.map((b, i) => (
              <label className="flex" key={i}>
                {b.exercise ? t(b.exercise.name) : b.phase || b.note || "—"}
                <input
                  type="number"
                  min="0"
                  max="180"
                  required
                  value={times[i]}
                  onChange={(e) =>
                    minutes(
                      times.map((n, j) => (j === i ? +e.target.value : n)),
                    )
                  }
                />
              </label>
            ))}
            {record.method && (
              <label>
                {t(
                  "Целевое действие появилось в свободной игре?|Was the target action seen in free play?",
                )}
                <select
                  aria-label="Transfer"
                  value={record.method.outcome ?? ""}
                  onChange={(e) =>
                    log({
                      ...record,
                      method: {
                        ...record.method!,
                        outcome:
                          e.target.value === "ready"
                            ? "ready"
                            : e.target.value === "repeat"
                              ? "repeat"
                              : undefined,
                      },
                    })
                  }
                >
                  <option value="">{t("Не проверяли|Not checked")}</option>
                  <option value="repeat">{t("Нужно повторить|Repeat")}</option>
                  <option value="ready">
                    {t("Да, усложнить|Yes, progress")}
                  </option>
                </select>
              </label>
            )}
            <label>
              {t(
                "Что получилось и что повторить?|What worked and what to repeat?",
              )}
              <textarea
                value={record.review}
                onChange={(e) => log({ ...record, review: e.target.value })}
              />
            </label>
            <button
              className="lime"
              disabled={!times.some(Boolean) || !record.team.trim()}
            >
              {t("В журнал|Log session")}
            </button>
          </form>
        )}
        {modal === "print" && print && (
          <>
            <SheetTools
              q={print}
              done={isReport}
              light={paperField}
              toggle={() => switchField(!paperField)}
              view={layout}
              change={setLayout}
              t={t}
            />
            {summary(print)}
          </>
        )}
      </dialog>
      {modal === "print" && print && <div id="paper">{summary(print)}</div>}
    </>
  );
}
function clearLink() {
  if ([mark, drillMark].some((m) => location.hash.startsWith(m)))
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
}
function Numeric({
  n,
  max,
  change,
}: {
  n: number;
  max: number;
  change: (n: number) => void;
}) {
  const [v, set] = useState(String(n));
  useEffect(() => set(String(n)), [n]);
  return (
    <input
      type="number"
      min="1"
      max={max}
      value={v}
      onBlur={() => set(String(n))}
      onChange={(e) => {
        const x = e.target.value;
        set(x);
        if (+x > 0 && +x <= max && Number.isInteger(+x)) change(+x);
      }}
    />
  );
}
/* Closing a dialog goes back in history; the browser must not undo our scroll. */
history.scrollRestoration = "manual";
function mount() {
  createRoot(document.getElementById("root")!).render(
    route.has("welcome") ||
      (!route.has("studio") && import.meta.env.VITE_PUBLIC_HOME === "true") ? (
      <Welcome />
    ) : (
      <App />
    ),
  );
}
// The review batch is absent from the public bundle, not simply hidden in UI.
// Vite statically removes this import unless the private build opts in.
if (import.meta.env.VITE_COACH_REVIEW === "66") {
  void import("./review66").then(({ review66 }) => {
    pilot = review66;
    catalogue = [...catalogue, ...pilot];
    mount();
  }, () => mount()); // offline review chunk failure leaves the original catalogue
} else mount();
if (
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const hadVersion = !!navigator.serviceWorker.controller;
    if (hadVersion)
      navigator.serviceWorker.addEventListener("controllerchange", () =>
        window.dispatchEvent(new Event("touchline-update")),
      );
    /* Phones keep the page alive for days, so look again on return. */
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {});
    });
  });
