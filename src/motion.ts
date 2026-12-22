import type { Drill, Piece } from "./data.ts";
import { dimensions, playback } from "./spatial.ts";
/* Everything the 3D scene needs to know about movement, worked out once per
   drill. Reading it at any moment gives the same pose, so scrubbing, replay
   and video export all match. Metres and seconds. */
export type Pose = {
  x: number;
  z: number;
  /** Direction the body faces, radians around the vertical axis. */
  turn: number;
  /** 0 standing, 1 running. */
  effort: number;
  /** Position in the stride, radians. */
  stride: number;
  /** Seconds from the closest kick, Infinity when there is none. */
  kick: number;
};
type Track = Omit<Pose, "kick">[];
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
      if (speed > 0.3) want = Math.atan2(b.x - a.x, b.z - a.z);
      else if (ball) want = Math.atan2(ball.x - p.x, ball.z - p.z);
      turn = Number.isNaN(turn)
        ? want
        : turn + wrap(want - turn) * Math.min(1, dt * 9);
      p.turn = turn;
    });
  }
  /* A kick is the moment a ball at somebody's feet runs away from them. */
  const kicks = new Map<string, number[]>();
  const ahead = Math.max(1, Math.round(0.3 / dt));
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
      return {
        x: mix(a.x, b.x, u),
        z: mix(a.z, b.z, u),
        turn: a.turn + wrap(b.turn - a.turn) * u,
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
