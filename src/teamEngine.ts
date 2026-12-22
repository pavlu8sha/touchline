import type { Drill, Piece } from "./data.ts";
import { dimensions } from "./spatial.ts";

export type Tactics = NonNullable<Drill["tactics"]>;
export type Side = "red" | "blue";
type Point = { x: number; y: number };
type Player = Point & { id: string; type: Side };
export const defaults: Tactics = {
  blue: { attack: "combine", defence: "press" },
  red: { attack: "direct", defence: "cover" },
  seconds: 10,
};
export const attacks = {
  combine: "Короткий пас|Short passing",
  wide: "Через фланги|Play wide",
  direct: "Прорыв|Drive forward",
};
export const defences = {
  cover: "Закрывать центр|Protect centre",
  press: "Прессинг|Press",
  mark: "Опека|Mark",
};
export const actions = {
  parry: "Отбил мяч|Parry",
  save: "Сейв|Save",
  pass: "Пас|Pass",
  steal: "Отбор|Tackle",
  cut: "Перехват|Interception",
  goal: "Гол|Goal",
  block: "Блок|Block",
  line: "Выход за линию|Crossed line",
  touch: "Приём|Control",
};
type Event = {
  tick: number;
  side: Side;
  number: number;
  kind: keyof typeof actions;
};
export const formats = [
  [2, 1],
  [3, 2],
  [4, 4],
] as const;
export function formation(blue: number, red: number): Piece[] {
  const frame: Piece[] = [];
  for (const type of ["blue", "red"] as const) {
    const n = type === "blue" ? blue : red;
    for (let i = 0; i < n; i++) {
      const x =
        type === "blue" ? [60, 100, 94, 38][i] : [176, 212, 199, 244][i];
      const y = n === 1 ? 75 : n === 2 ? (i ? 110 : 48) : [75, 28, 122, 75][i];
      frame.push({ id: type + i, type, x, y });
    }
  }
  return [
    ...frame,
    { type: "ball", id: "ball", x: 66, y: frame[0].y },
    { type: "goal", id: "left", x: 12, y: 75 },
    { type: "goal", id: "right", x: 288, y: 75 },
  ];
}
export function invalid(frame: Piece[]) {
  if (frame.filter((q) => q.type === "ball").length !== 1)
    return "На поле нужен один мяч.|Place exactly one ball.";
  for (const side of ["blue", "red"]) {
    const n = frame.filter((p) => p.type === side).length;
    if (!n || n > 11)
      return "Поставьте от 1 до 11 игроков каждого цвета.|Place 1 to 11 players per side.";
  }
  if (new Set(frame.map((q) => q.id)).size !== frame.length)
    return "Повторяются номера фигур.|Duplicate piece IDs.";
  return "";
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
function approach(p: Point, target: Point, step: number) {
  const f = Math.min(1, step / Math.max(0.001, distance(p, target)));
  p.x += (target.x - p.x) * f;
  p.y += (target.y - p.y) * f;
}
function nearest<T extends Point>(group: T[], p: Point) {
  return group.reduce((a, b) => (distance(a, p) <= distance(b, p) ? a : b));
}
// Build ordinary half-second keyframes so the coach can refine every run.
export function playTeam(frame: Piece[], field: string, tactics: Tactics) {
  const reason = invalid(frame);
  if (reason) throw Error(reason);
  const [w, h] = dimensions(field);
  const toWorld = (p: Point) => ({
    x: ((p.x - 10) * w) / 280,
    y: ((p.y - 9) * h) / 132,
  });
  const home = frame.map((p) => ({ ...p, ...toWorld(p) }));
  const players = home
    .filter((p) => p.type === "blue" || p.type === "red")
    .map((p) => ({ id: p.id, type: p.type as Side, x: p.x, y: p.y }));
  const ball = home.find((p) => p.type === "ball")!;
  const teams = {
    blue: players.filter((p) => p.type === "blue"),
    red: players.filter((p) => p.type === "red"),
  };
  const goals = home.filter((p) => p.type === "goal");
  const rating = (p: Player, k: "pace" | "vision" | "reaction") =>
    (tactics[p.type].profiles?.find((v) => v.id === p.id)?.[k] ?? 3) - 3;
  const keeper = (p: Player) => tactics[p.type].keeper === p.id;
  const frames: Piece[][] = [
    frame.map(({ motion, parriedBy, ...p }) => ({ ...p })),
  ];
  const events: Event[] = [];
  const record = (tick: number, p: Player, kind: Event["kind"]) =>
    events.push({
      tick,
      side: p.type,
      number: teams[p.type].indexOf(p) + 1,
      kind,
    });
  const bounds = (p: Point) => {
    p.x = clamp(p.x, 0.3, w - 0.3);
    p.y = clamp(p.y, 0.3, h - 0.3);
  };
  let owner = nearest(players, ball),
    held = 0,
    previous = "",
    finished = false;
  let flight:
    | { receiver?: Player; target: Point; shooter: Player; goal: boolean }
    | undefined;
  let rebound: Point | undefined;
  let protectedUntil = 0;
  let loose = distance(owner, ball) > 1.3;
  for (let tick = 1; tick <= tactics.seconds * 2 && !finished; tick++) {
    let parriedBy: string | undefined;
    if (rebound) {
      ball.x = rebound.x;
      ball.y = rebound.y;
      rebound = undefined;
    }
    const side = owner.type,
      other = side === "blue" ? "red" : "blue",
      dir = side === "blue" ? 1 : -1;
    const mates = teams[side],
      opponents = teams[other];
    const { attack } = tactics[side],
      { defence } = tactics[other];
    const targets = goals.filter((p) => dir * (p.x - w / 2) > 0);
    const target = targets.length
      ? nearest(targets, owner)
      : { x: dir === 1 ? w : 0, y: owner.y };
    const guard = targets.length ? opponents.find(keeper) : undefined;
    const fielders = opponents.filter((p) => p !== guard);
    const closing = nearest(fielders.length ? fielders : opponents, ball);
    const cover = fielders
      .filter((p) => p !== closing)
      .sort((a, b) => distance(a, ball) - distance(b, ball))[0];
    const outlet = keeper(owner) && mates.length > 1;
    const vision = rating(owner, "vision");
    const lane = (end: Point) =>
      Math.min(
        ...opponents.map((p) => {
          const dx = end.x - ball.x,
            dy = end.y - ball.y;
          const t = clamp(
            ((p.x - ball.x) * dx + (p.y - ball.y) * dy) /
              (dx * dx + dy * dy || 1),
            0,
            1,
          );
          return distance(p, { x: ball.x + t * dx, y: ball.y + t * dy });
        }),
      );
    if (!flight && !loose) {
      const near = distance(owner, closing);
      if (
        held >= 1 &&
        targets.length &&
        !outlet &&
        distance(owner, target) < Math.min(9, w * 0.32)
      ) {
        const aim = guard
          ? {
              x: target.x,
              y: clamp(
                target.y +
                  (guard.y >= target.y ? -1 : 1) * Math.min(1.1, h * 0.06),
                0.3,
                h - 0.3,
              ),
            }
          : target;
        flight = { target: aim, goal: true, shooter: owner };
      } else if (
        mates.length > 1 &&
        held >= 1 &&
        (outlet || near < 3.6 || attack !== "direct")
      ) {
        const score = (p: Player) =>
          dir * (p.x - owner.x) * 0.64 +
          Math.min(4, lane(p)) * (1.2 + vision * 0.18) +
          (attack === "wide" ? Math.abs(p.y - h / 2) : 0) -
          distance(p, owner) * (0.22 - vision * 0.07) -
          (p.id === previous ? 3 : 0);
        const receiver = mates
          .filter((q) => q !== owner)
          .sort((a, b) => score(b) - score(a))[0];
        if (
          (outlet && (lane(receiver) > 0.5 || held >= 2)) ||
          (score(receiver) > 1 && lane(receiver) > 0.85 - vision * 0.09) ||
          (near < 2.1 && lane(receiver) > 0.65)
        ) {
          flight = { receiver, target: receiver, goal: false, shooter: owner };
          record(tick, owner, "pass");
        }
      }
    }
    // Resolve decisions from a common position snapshot before moving anyone.
    const aims = players
      .map((p) => {
        const team = teams[p.type];
        const n = team.indexOf(p);
        if (keeper(p) && (p !== owner || loose) && p !== flight?.receiver) {
          const facing = p.type === "blue" ? 1 : -1;
          const own = goals.filter((g) => facing * (g.x - w / 2) < 0);
          if (own.length) {
            const goal = nearest(own, ball);
            const gap = distance(goal, ball);
            const shooting = flight?.goal && p === guard;
            const rush =
              gap < Math.min(w * 0.2, 5) && !flight && (loose || p === guard);
            const point = shooting ? flight!.target : ball;
            const depth = shooting ? 0.45 : clamp(gap * 0.15, 0.6, 2.2);
            return {
              target: rush
                ? ball
                : {
                    x: goal.x + facing * depth,
                    y:
                      goal.y +
                      clamp(
                        (point.y - goal.y) *
                          (shooting ? 1 : depth / Math.max(1, gap)),
                        -2,
                        2,
                      ),
                  },
              step: shooting
                ? 1 + rating(p, "reaction") * 0.25
                : rush
                  ? 2.45
                  : 1.6,
            };
          }
        }
        if (
          tick <= protectedUntil &&
          p.type !== side &&
          !flight &&
          distance(p, owner) < 2
        )
          return { target: { x: owner.x + dir * 2.5, y: p.y }, step: 1.5 };
        if (loose) return { target: ball, step: 2.1 };
        if (p.type !== side) {
          if (
            p === closing &&
            !flight &&
            (defence === "press" || distance(p, ball) < 3.3)
          )
            return { target: ball, step: defence === "press" ? 2.45 : 1.8 };
          if (flight && p === closing)
            return {
              target: flight.target,
              step: defence === "press" ? 1.5 : 1,
            };
          // Cover the inside shoulder behind the first presser, shading the nearest passing option.
          if (defence === "press" && p === cover) {
            const outlets = mates.filter((m) => m !== owner);
            const option = outlets.length ? nearest(outlets, p) : owner;
            return {
              target: {
                x: ball.x + dir * 2.6,
                y: ball.y * 0.48 + option.y * 0.32 + h * 0.1,
              },
              step: 2.15,
            };
          }
          if (defence === "mark") {
            const mark = mates[n % mates.length];
            return { target: { x: mark.x + dir * 1.1, y: mark.y }, step: 1.95 };
          }
          return {
            target: {
              x: ball.x + dir * (defence === "press" ? 3 : 5),
              y:
                h / 2 +
                (ball.y - h / 2) * 0.4 +
                (n - (team.length - 1) / 2) * Math.min(3, h / team.length),
            },
            step: 1.65,
          };
        }
        if (p === owner)
          return {
            target,
            step:
              outlet && !flight
                ? 0.25
                : flight?.goal
                  ? 0.5
                  : attack === "direct"
                    ? 2.65
                    : 1.85,
          };
        if (p === flight?.receiver)
          return { target: { x: p.x + dir * 0.6, y: p.y }, step: 0.6 };
        const laneY = (h * (n + 1)) / (team.length + 1);
        const width =
          attack === "wide" ? 1.45 : attack === "combine" ? 0.78 : 1;
        const base = {
          x: owner.x + dir * (attack === "direct" ? 7 : 5.6),
          y: h / 2 + (laneY - h / 2) * width,
        };
        bounds(base);
        const support = (q: Point) => {
          const room = Math.min(
            3,
            ...players.filter((m) => m !== p).map((m) => distance(m, q)),
          );
          return (
            Math.min(2, lane(q)) * (1 + rating(p, "vision") * 0.2) +
            room * 0.65 -
            distance(base, q) * 0.45 -
            distance(p, q) * 0.1
          );
        };
        const options = [
          base,
          ...[-1, 1].flatMap((sign) => [
            { x: base.x, y: base.y + sign * 2.8 },
            { x: base.x + dir * sign * 3, y: base.y },
            { x: p.x + dir * 2, y: p.y + sign * 2 },
          ]),
        ];
        options.forEach(bounds);
        return {
          target: options.sort((a, b) => support(b) - support(a))[0],
          step: 2.1,
        };
      })
      .map((a) => ({ ...a, target: { ...a.target } }));
    const beforeGuard = guard?.y ?? 0;
    players.forEach((p, j) => {
      approach(p, aims[j].target, aims[j].step * (1 + 0.1 * rating(p, "pace")));
      bounds(p);
    });
    for (const [j, p] of players.entries())
      for (const q of players.slice(j + 1)) {
        const gap = distance(p, q);
        if (gap >= 0.72) continue;
        const x = gap ? (q.x - p.x) / gap : 1,
          y = gap ? (q.y - p.y) / gap : 0;
        const shift = (0.72 - gap) / 2;
        p.x -= x * shift;
        p.y -= y * shift;
        q.x += x * shift;
        q.y += y * shift;
        bounds(p);
        bounds(q);
      }
    let action: "pass" | "shot" | "carry" = "carry";
    if (loose) {
      owner = nearest(players, ball);
      if (distance(owner, ball) < 1.3) {
        loose = false;
        record(tick, owner, "touch");
      }
    } else if (flight) {
      action = flight.goal ? "shot" : "pass";
      const start = { x: ball.x, y: ball.y };
      approach(ball, flight.target, flight.goal ? 10 : 7);
      const dx = ball.x - start.x,
        dy = ball.y - start.y;
      const hit = opponents
        .map((p) => ({
          p,
          t: clamp(
            ((p.x - start.x) * dx + (p.y - start.y) * dy) /
              (dx * dx + dy * dy || 1),
            0,
            1,
          ),
        }))
        .filter(
          ({ p, t }) =>
            distance(p, { x: start.x + dx * t, y: start.y + dy * t }) <
            (p === guard &&
            flight?.goal &&
            distance(p, target) < Math.min(5, w * 0.25)
              ? 1.15 + 0.17 * rating(p, "reaction")
              : 0.72 + 0.06 * rating(p, "reaction")),
        )
        .sort((a, b) => a.t - b.t)[0];
      if (hit) {
        owner = hit.p;
        const save =
          flight.goal &&
          owner === guard &&
          distance(owner, target) < Math.min(5, w * 0.25);
        const lateral = flight.target.y - beforeGuard;
        const stretch = Math.abs(lateral) + 0.08 * Math.hypot(dx, dy);
        if (save && stretch > 1.65 + 0.3 * rating(owner, "reaction")) {
          parriedBy = owner.id;
          const sign = Math.sign(lateral) || 1;
          ball.x = owner.x - dir * 0.35;
          ball.y = owner.y + sign * 0.75;
          bounds(ball);
          const speed = Math.min(4, Math.hypot(dx, dy) * 0.55 + 0.75);
          rebound = {
            x: ball.x - dir * speed * 0.75,
            y: ball.y + sign * speed * 0.66,
          };
          bounds(rebound);
          loose = true;
          record(tick, owner, "parry");
        } else {
          if (save) protectedUntil = tick + 3;
          record(tick, owner, save ? "save" : flight.goal ? "block" : "cut");
        }
        flight = undefined;
        held = 0;
        previous = "";
      } else if (distance(ball, flight.target) < 0.01) {
        if (flight.receiver) {
          previous = flight.shooter.id;
          owner = flight.receiver;
          held = 0;
          record(tick, owner, "touch");
        } else {
          record(tick, owner, "goal");
          finished = true;
        }
        flight = undefined;
      }
    } else {
      held++;
      const rival = nearest(opponents, owner);
      if (
        tick > protectedUntil &&
        held >= 2 &&
        distance(owner, rival) < 0.92 + 0.07 * rating(rival, "reaction") &&
        dir * (rival.x - owner.x) > -0.25
      ) {
        owner = rival;
        held = 0;
        previous = "";
        record(tick, owner, "steal");
      } else if (!targets.length && dir * (owner.x - w / 2) >= w / 2 - 0.6) {
        record(tick, owner, "line");
        finished = true;
      }
    }
    if (!flight && !loose && !finished) {
      ball.x = owner.x + (owner.type === "blue" ? 0.42 : -0.42);
      ball.y = owner.y;
      bounds(ball);
    }
    const changed = new Map([...players, ball].map((p) => [p.id, p]));
    frames.push(
      frames[0].map((p) => {
        const v = changed.get(p.id);
        if (!v) return { ...p };
        return {
          ...p,
          x: 10 + (280 * v.x) / w,
          y: 9 + (132 * v.y) / h,
          ...(p.type === "ball"
            ? {
                ...(parriedBy ? { parriedBy } : {}),
                motion: { action, start: 0, end: 100, curve: 0 },
              }
            : {}),
        };
      }),
    );
  }
  return { frames, events };
}
