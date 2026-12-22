import type { Drill, Piece } from "./data.ts";
export type Setup = NonNullable<Drill["duel"]>;
export const initial: Setup = {
  pressure: 2,
  delay: 220,
  aim: 1.1,
  height: 1,
  speed: 14,
};
export const outcomes = {
  goal: "Гол|Goal",
  save: "Вратарь отбил мяч|Parried",
  steal: "Отбор|Tackle",
  post: "Штанга|Post",
  bar: "Перекладина|Crossbar",
  wide: "Мимо|Wide",
  bounce: "Отскок от газона|Turf bounce",
  contact: "Плечом к плечу|Shoulder challenge",
  shot: "Удар|Shot",
};
type Event = { time: number; type: keyof typeof outcomes };
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
const smooth = (x: number) => {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
};
const duration = 4,
  rate = 120,
  dt = 1 / rate,
  line = 10.8,
  half = 1.8,
  radius = 0.116,
  gravity = 9.81;
const piece = (
  id: string,
  type: Piece["type"],
  x: number,
  z: number,
  altitude = 0,
): Piece => ({
  id,
  type,
  x: 150 + (clamp(x, -12, 12) * 280) / 24,
  y: 75 + (clamp(z, -9, 9) * 132) / 18,
  ...(altitude > 0 ? { altitude } : {}),
});

// World coordinates in metres. Integrate once so seeking and MP4 rendering agree.
export function simulate(settings: Setup) {
  const { pressure, delay, aim, height, speed } = settings;
  const events: Event[] = [];
  const frames: Piece[][] = [];
  let ax = -5,
    az = 0,
    dx = -4.3,
    dz = -3,
    bx = -4.55,
    bz = 0,
    y = 0,
    vx = 0,
    vz = 0,
    vy = 0;
  let stolen = false,
    shot = false,
    finished = false,
    contact = false,
    keeperZ = 0;
  const samples: { dive: number; reach: number; brace: number }[] = [];
  const side = Math.sign(aim) || 1;
  const reaction = 2 + delay / 1000;
  const diveEnd = reaction + 0.49;
  let saveHeight = 0;
  for (let step = 0; step <= duration * rate; step++) {
    const t = step / rate;
    const event = (type: Event["type"]) => events.push({ time: t, type });
    if (step > 0) {
      const drive = clamp(t / 2);
      ax = -5 + 7 * drive + 1.3 * (1 - Math.exp(-2 * Math.max(0, t - 2)));
      az = 0.56 * Math.sin(drive * Math.PI);
      // The defender closes the carrier's outside shoulder with a bounded running speed.
      if (!stolen) {
        const tx = (shot ? ax : bx) + 0.14,
          tz = shot ? az - 1 : bz;
        const distance = Math.hypot(tx - dx, tz - dz);
        const move =
          t > 0.18
            ? Math.min(
                1,
                ((2.4 + pressure * 0.57) * dt) / Math.max(0.001, distance),
              )
            : 0;
        dx += (tx - dx) * move;
        dz += (tz - dz) * move;
        if (t < 2 && Math.hypot(dx - bx, dz - bz) < 1.02 && pressure >= 4) {
          stolen = true;
          event("steal");
        }
      } else {
        dx -= 2.3 * dt;
        dz -= 0.65 * dt;
      }
      const gap = Math.hypot(ax - dx, az - dz);
      if (gap < 0.62) {
        const nx = (ax - dx) / (gap || 1),
          nz = (az - dz) / (gap || 1);
        const overlap = 0.62 - gap;
        ax += nx * overlap * 0.35;
        az += nz * overlap * 0.35;
        dx -= nx * overlap * 0.65;
        dz -= nz * overlap * 0.65;
        if (!contact) {
          event("contact");
          contact = true;
        }
      }
      if (stolen) {
        const k = smooth(
          (t - events.find((e) => e.type === "steal")!.time) / 0.25,
        );
        bx += (dx - 0.42 - bx) * k;
        bz += (dz - bz) * k;
      } else if (step <= 2 * rate) {
        bx = ax + 0.45 + 0.12 * Math.sin(4 * Math.PI * t) ** 2;
        bz = az + 0.085 * Math.sin(4 * Math.PI * t);
        if (step === 2 * rate) {
          shot = true;
          event("shot");
          vx = speed;
          const seconds = (line - bx) / speed;
          vz = (aim - bz) / seconds;
          vy = (height - radius) / seconds + (gravity * seconds) / 2;
        }
      } else {
        bx += vx * dt;
        bz += vz * dt;
        y += vy * dt - (gravity * dt * dt) / 2;
        vy -= gravity * dt;
        if (y < 0) {
          y = 0;
          if (vy < -0.8) {
            event("bounce");
            vy *= -0.53;
            vx *= 0.83;
            vz *= 0.83;
          } else {
            vy = 0;
            vx *= 0.984;
            vz *= 0.984;
          }
        }
        if (
          !finished &&
          bx >= line - 0.65 &&
          t >= reaction &&
          Math.abs(bz - keeperZ) < 0.53 + 0.48 * smooth((t - reaction) / 0.3) &&
          y < 1.84
        ) {
          event("save");
          finished = true;
          saveHeight = y;
          vx = -0.36 * vx;
          vz = side * 3.1;
          vy = 1.65;
        }
        if (!finished && bx >= line - 0.04) {
          const lateral = Math.abs(bz),
            high = y + radius;
          const post = Math.abs(lateral - half) < 0.17 && high < 1.97;
          const bar = Math.abs(high - 1.8) < 0.17 && lateral <= half + 0.17;
          if (post || bar) {
            event(post ? "post" : "bar");
            vx *= -0.56;
            if (post) vz += side * (lateral < half ? -2 : 2);
            else vy = -Math.max(2, Math.abs(vy) * 0.7);
          } else if (lateral < half && high < 1.8) {
            event("goal");
            vx *= 0.15;
            vz *= 0.1;
            vy *= 0.25;
          } else event("wide");
          finished = true;
        }
        if (bx > 11.83) {
          bx = 11.83;
          vx = 0;
          vz *= 0.8;
        }
      }
    }
    const dive = shot
      ? smooth((t - reaction) / 0.46) *
        (1 - smooth((t - diveEnd - 0.26) / 0.73))
      : 0;
    if (shot) {
      const wanted = clamp(aim * 0.62, -0.84, 0.84);
      keeperZ = wanted * smooth((t - reaction) / 0.5);
    } else keeperZ = clamp(bz * 0.13, -0.44, 0.44);
    const reach = shot ? clamp((saveHeight || height) - 0.7, -0.6, 0.85) : 0;
    samples.push({
      dive: dive * side * clamp(Math.abs(aim) / 1.15),
      reach,
      brace: clamp(1 - (Math.hypot(ax - dx, az - dz) - 0.62) / 0.45),
    });
    frames.push([
      piece("striker", "blue", ax, az),
      piece("marker", "red", dx, dz),
      piece("keeper", "red", line - 0.55, keeperZ),
      piece("ball", "ball", bx, bz, y),
      piece("net", "goal", line, 0),
    ]);
  }
  const idx = (progress: number) =>
    Math.round(clamp(progress) * duration * rate);
  return {
    events,
    save: events.find((e) => e.type === "save")?.time,
    seconds: duration,
    illustration: false,
    at: (progress: number) => frames[idx(progress)],
    pose: (progress: number) => samples[idx(progress)],
  };
}
export function duelDrill(duel: Setup, id: string): Drill {
  const sim = simulate(duel);
  return {
    id,
    duel,
    name: "Дуэль у ворот|Goal duel",
    topic: 3,
    age: 10,
    min: 10,
    level: 2,
    field: "24 × 18",
    pitch: "blank",
    size: 3,
    balls: 1,
    goals: 1,
    cones: 0,
    bibs: 2,
    tempo: 0.4,
    goal: "Завершить атаку под давлением.|Finish under pressure.",
    rules:
      "Один нападающий, защитник и вратарь. Веди мяч к воротам, укрой от защитника и пробей. После эпизода поменяйтесь ролями.|One striker, a defender and a keeper. Drive towards goal, shield and shoot. Rotate after each attempt.",
    cue: "Перед ударом посмотри на позицию вратаря.|Check the keeper before striking.",
    easy: "Дай нападающему фору.|Give the striker a head start.",
    hard: "Сократи дистанцию до защитника.|Start the defender closer.",
    frames: Array.from({ length: 11 }, (_, i) =>
      sim.at(i / 10).map(({ altitude, ...p }) => p),
    ),
  };
}
