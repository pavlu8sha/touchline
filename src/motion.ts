import type { Drill, Piece } from "./data.ts";
import { dimensions, playback, possession } from "./spatial.ts";
/* Everything the 3D scene needs to know about movement, worked out once per
   drill. Reading it at any moment gives the same pose, so scrubbing, replay
   and video export all match. Metres and seconds. */
export type Pose = {
  x: number;
  z: number;
  /** Direction the body faces, radians around the vertical axis. */
  glance?: number;
  surface?: "inside" | "outside" | "sole";
  dive?: { amount: number; side: number; lift: number; x: number; z: number };
  turn: number;
  /** 0 standing, 1 running. */
  effort: number;
  /** Position in the stride, radians. */
  stride: number;
  /** Seconds from the closest kick, Infinity when there is none. */
  kick: number;
  receive: number;
  foot: number;
  power: number;
};
type Track = Omit<Pose, "kick" | "receive" | "foot" | "power">[];
const RATE = 30;
const isPlayer = (p: Piece) => p.type === "blue" || p.type === "red";
export const keyOf = (p: Piece) => p.type + p.id;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Children are shorter; on a big pitch figures grow to stay readable. */
export function figure(d: Drill) {
  const tall = Math.min(1.78, Math.max(1.1, 0.82 + d.age * 0.06)),
    [w, h] = dimensions(d.field);
  return Math.min(2.6, Math.max(tall, Math.max(w, h) / 11.5) / 1.78);
}
export function ground(d: Drill) {
  const [w, h] = dimensions(d.field);
  /* The touchlines of the 2D board are 280 × 132 units apart. */
  return {
    w,
    h,
    x: (n: number) => ((n - 150) / 280) * w,
    z: (n: number) => ((n - 75) / 132) * h,
  };
}
export function choreography(d: Drill) {
  const play = playback(d),
    { x, z } = ground(d),
    size = figure(d),
    count = Math.max(1, Math.ceil(play.seconds * RATE)),
    dt = play.seconds / count || 1 / RATE;
  const shots = Array.from({ length: count + 1 }, (_, i) => {
    const at = new Map<string, { x: number; z: number; type: string }>();
    for (const p of play.at(i / count))
      if (isPlayer(p) || p.type === "ball")
        at.set(keyOf(p), { x: x(p.x), z: z(p.y), type: p.type });
    return at;
  });
  const players = new Map<string, Track>(),
    balls = new Map<string, { x: number; z: number }[]>();
  for (const [key, { type }] of shots.flatMap((s) => [...s])) {
    if (players.has(key) || balls.has(key)) continue;
    let known = shots.find((s) => s.has(key))!.get(key)!;
    const line = shots.map((s) => {
      known = s.get(key) ?? known;
      return { x: known.x, z: known.z };
    });
    if (type === "ball") balls.set(key, line);
    else
      players.set(
        key,
        line.map((p) => ({ ...p, turn: 0, effort: 0, stride: 0 })),
      );
  }
  const saves = new Map<
    string,
    { time: number; side: number; x: number; z: number }[]
  >();
  d.frames.forEach((frame, i) => {
    const ball = frame.find(
      (p) => p.type === "ball" && p.parriedBy && p.motion?.action === "shot",
    );
    if (!ball) return;
    const keeper = frame.find(
      (p) => p.id === ball.parriedBy && keepersForFrame(p),
    );
    function keepersForFrame(p: Piece) {
      return (
        (p.type === "blue" || p.type === "red") &&
        d.tactics?.[p.type].keeper === p.id
      );
    }
    if (!keeper) return;
    const key = keyOf(keeper);
    const side =
      (keeper.type === "red" ? 1 : -1) * Math.sign(ball.y - keeper.y);
    saves.set(key, [
      ...(saves.get(key) ?? []),
      {
        time: (i - 1 + (ball.motion?.end ?? 100) / 100) * (d.tempo ?? 1.4),
        side: side || 1,
        x: x(ball.x),
        z: z(ball.y),
      },
    ]);
  });
  const near = (i: number, p: { x: number; z: number }) => {
    let best: { x: number; z: number } | undefined,
      far = Infinity;
    for (const line of balls.values()) {
      const m = Math.hypot(line[i].x - p.x, line[i].z - p.z);
      if (m < far) [best, far] = [line[i], m];
    }
    return { ball: best, far };
  };
  const reach = Math.max(1.1 * size, 1);
  const keepers = new Set(
    d.frames[0]
      .filter(
        (p) =>
          (p.type === "blue" || p.type === "red") &&
          d.tactics?.[p.type].keeper === p.id,
      )
      .map(keyOf),
  );
  for (const [key, track] of players) {
    const step = track.map((p, i) =>
      i ? Math.hypot(p.x - track[i - 1].x, p.z - track[i - 1].z) : 0,
    );
    let walked = 0,
      turn = NaN;
    track.forEach((p, i) => {
      walked += step[i];
      p.stride = (walked * 2 * Math.PI) / (1.9 * size);
      let sum = 0;
      for (let k = i - 3; k <= i + 4; k++) sum += step[k] ?? 0;
      const speed = sum / 8 / dt;
      p.effort = Math.min(1, speed / (2.6 * size));
      const a = track[Math.max(0, i - 1)],
        b = track[Math.min(count, i + 2)],
        { ball } = near(i, p);
      let want = key.startsWith("blue") ? Math.PI / 2 : -Math.PI / 2;
      if (keepers.has(key) && ball)
        want = Math.atan2(ball.x - p.x, ball.z - p.z);
      else if (speed > 0.3) want = Math.atan2(b.x - a.x, b.z - a.z);
      else if (ball) want = Math.atan2(ball.x - p.x, ball.z - p.z);
      turn = Number.isNaN(turn)
        ? want
        : turn + wrap(want - turn) * Math.min(1, dt * 9);
      p.turn = turn;
    });
  }
  type Contact = { time: number; foot: number; power: number; turn: number };
  const releases = new Map<string, Contact[]>(),
    catches = new Map<string, Contact[]>();
  const tempo = d.tempo ?? 1.4;
  if (d.duel) {
    const hit =
      "events" in play ? play.events.find((e) => e.type === "shot") : undefined;
    if (hit)
      releases.set("bluestriker", [
        { time: hit.time, foot: 1, power: 1, turn: Math.PI / 2 },
      ]);
  } else
    for (let i = 0; i < d.frames.length - 1; i++) {
      for (const ball of d.frames[i]) {
        if (ball.type !== "ball") continue;
        const link = possession(d, i, ball);
        if (!link || link.linked) continue;
        const end = d.frames[i + 1].find((q) => q.id === ball.id)!;
        const dx = x(end.x) - x(ball.x),
          dz = z(end.y) - z(ball.y);
        if (Math.hypot(dx, dz) < 0.65) continue;
        const add = (
          player: Piece | undefined,
          point: Piece,
          release: boolean,
        ) => {
          const map = release ? releases : catches;
          const start = end.motion?.start ?? 0,
            finish = end.motion?.end ?? 100;
          const time = tempo * (i + (release ? start : finish) / 100);
          // A delayed release or early arrival may have a different player in reach.
          if ((release && start > 0) || (!release && finish < 100)) {
            let gap = 1.15;
            player = undefined;
            for (const q of play.at(time / play.seconds)) {
              if (!isPlayer(q)) continue;
              const distance = Math.hypot(
                x(point.x) - x(q.x),
                z(point.y) - z(q.y),
              );
              if (distance < gap) {
                player = q;
                gap = distance;
              }
            }
          }
          if (!player) return;
          const key = keyOf(player);
          const turn = release ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz);
          const lateral =
            (x(point.x) - x(player.x)) * Math.cos(turn) -
            (z(point.y) - z(player.y)) * Math.sin(turn);
          const power =
            end.motion?.action === "shot"
              ? 1
              : end.motion?.action === "loft"
                ? 0.88
                : 0.68;
          map.set(key, [
            ...(map.get(key) ?? []),
            { time, turn, foot: lateral < -0.02 ? -1 : 1, power },
          ]);
        };
        if (!ball.parriedBy) add(link.first, ball, true);
        if (!end.parriedBy) add(link.last, end, false);
      }
    }
  // Static diagrams have inferred paths rather than authored contact times.
  /* A kick is the moment a ball at somebody's feet runs away from them. */
  const kicks = new Map<string, number[]>();
  const ahead = Math.max(1, Math.round(0.3 / dt));
  if (d.frames.length === 1)
    for (const line of balls.values()) {
      let quiet = 0;
      for (let i = 0; i + ahead <= count; i++) {
        if (i < quiet) continue;
        let who = "",
          gap = reach;
        for (const [key, track] of players) {
          const m = Math.hypot(line[i].x - track[i].x, line[i].z - track[i].z);
          if (m < gap) [who, gap] = [key, m];
        }
        if (!who) continue;
        const later = players.get(who)![i + ahead],
          away = Math.hypot(
            line[i + ahead].x - later.x,
            line[i + ahead].z - later.z,
          );
        if (away - gap < 0.75 * size) continue;
        kicks.set(who, [...(kicks.get(who) ?? []), i * dt]);
        quiet = i + ahead * 2;
      }
    }
  /* The ball that travels most leads the follow camera. */
  const length = (l: { x: number; z: number }[]) =>
    l.reduce(
      (n, p, i) => n + (i ? Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) : 0),
      0,
    );
  const lead = [...balls.values(), ...players.values()]
    .slice(0, balls.size || undefined)
    .sort((a, b) => length(b) - length(a))[0];
  const calm = lead?.map((_, i) => {
    let sx = 0,
      sz = 0,
      n = 0;
    for (let k = -12; k <= 12; k++) {
      const p = lead[Math.min(count, Math.max(0, i + k))],
        weight = 13 - Math.abs(k);
      sx += p.x * weight;
      sz += p.z * weight;
      n += weight;
    }
    return { x: sx / n, z: sz / n };
  });
  function between(progress: number) {
    const at = Math.min(1, Math.max(0, progress)) * count,
      i = Math.min(count - 1, Math.floor(at));
    return { i, u: at - i };
  }
  const mix = (a: number, b: number, u: number) => a + (b - a) * u;
  return {
    ...play,
    size,
    players: [...players.keys()],
    pose(key: string, progress: number): Pose | undefined {
      const track = players.get(key);
      if (!track) return;
      const { i, u } = between(progress),
        a = track[i],
        b = track[i + 1],
        now = progress * play.seconds;
      let kick = Infinity;
      for (const t of kicks.get(key) ?? [])
        if (Math.abs(now - t) < Math.abs(kick)) kick = now - t;
      const closest = (map: Map<string, Contact[]>) =>
        map
          .get(key)
          ?.reduce((best, v) =>
            Math.abs(now - v.time) < Math.abs(now - best.time) ? v : best,
          );
      const hit = closest(releases),
        receive = closest(catches);
      if (hit) kick = now - hit.time;
      const arrival = receive ? now - receive.time : Infinity;
      const contact = Math.abs(kick) <= Math.abs(arrival) ? hit : receive;
      let turn = a.turn + wrap(b.turn - a.turn) * u;
      if (contact) {
        const weight = Math.max(0, 1 - Math.abs(now - contact.time) / 0.38);
        turn += wrap(contact.turn - turn) * weight * weight * (3 - 2 * weight);
      }
      let glance = 0;
      if (
        d.tactics &&
        !keepers.has(key) &&
        receive &&
        arrival > -0.85 &&
        arrival < 0.22 &&
        Math.abs(kick) > 0.2
      ) {
        const forward = key.startsWith("blue") ? Math.PI / 2 : -Math.PI / 2;
        const side = key.startsWith("blue") ? "blue" : "red";
        // Check the nearest marker on the blind side before opening to play forward.
        let look = forward,
          nearest = 5;
        for (const [id, other] of players) {
          if (id.startsWith(side)) continue;
          const dx = other[i].x - a.x,
            dz = other[i].z - a.z;
          const gap = Math.hypot(dx, dz),
            angle = Math.atan2(dx, dz);
          if (gap < nearest && Math.abs(wrap(angle - receive.turn)) > 0.9) {
            nearest = gap;
            look = angle;
          }
        }
        const open = wrap(forward - receive.turn);
        // Look over the shoulder, then track the incoming ball with an open stance.
        const scan = Math.sin(Math.PI * Math.min(1, (arrival + 0.85) / 0.65));
        const ready = Math.max(
          0,
          Math.min(1, (arrival + 0.6) / 0.4, (0.22 - arrival) / 0.22),
        );
        turn += wrap(receive.turn + open * 0.38 - turn) * ready;
        glance =
          Math.max(-1, Math.min(1, wrap(look - turn))) * scan +
          Math.max(-0.85, Math.min(0.85, wrap(receive.turn - turn))) *
            ready *
            (1 - scan);
      }
      let dive: Pose["dive"];
      for (const save of saves.get(key) ?? []) {
        const delta = now - save.time;
        if (delta < -0.44 || delta > 0.65) continue;
        const t = Math.max(0, 1 - Math.abs(delta) / (delta < 0 ? 0.44 : 0.65));
        const air = Math.min(1, Math.max(0, (delta + 0.41) / 0.45));
        dive = {
          ...save,
          amount: t * t * (3 - 2 * t),
          lift: 4 * 0.25 * air * (1 - air),
        };
        break;
      }
      let surface: Pose["surface"];
      if (d.tactics && receive && !keepers.has(key)) {
        const index = Math.min(count, Math.round(receive.time / dt));
        const p = track[index],
          q = track[Math.min(count, index + Math.round(0.32 / dt))];
        const dx = q.x - p.x,
          dz = q.z - p.z;
        const across =
          dx * Math.cos(receive.turn) - dz * Math.sin(receive.turn);
        surface =
          Math.hypot(dx, dz) < 0.22
            ? "sole"
            : across * receive.foot > 0.18
              ? "outside"
              : "inside";
      }
      return {
        dive,
        surface,
        glance,
        x: mix(a.x, b.x, u),
        z: mix(a.z, b.z, u),
        turn,
        receive: arrival,
        foot: contact?.foot ?? 1,
        power: hit?.power ?? 0.7,
        effort: mix(a.effort, b.effort, u),
        stride: mix(a.stride, b.stride, u),
        kick,
      };
    },
    /** Ground covered by a ball up to this moment, step by step. */
    trail(key: string) {
      return balls.get(key);
    },
    focus(progress: number) {
      if (!calm) return { x: 0, z: 0 };
      const { i, u } = between(progress);
      return {
        x: mix(calm[i].x, calm[i + 1].x, u),
        z: mix(calm[i].z, calm[i + 1].z, u),
      };
    },
  };
}
