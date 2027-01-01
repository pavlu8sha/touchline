import { sameGroup } from "./cycle.ts";
import {
  type Attendance,
  type Data,
  type Drill,
  type Plan,
  type Team,
  issues,
  drillEquipment,
  suits,
  today,
  uid,
} from "./data.ts";
import { family } from "./compose.ts";
const norm = (s: string) => s.trim().toLowerCase();
export const findTeam = (teams: Team[], name: string) =>
  name.trim() ? teams.find((g) => norm(g.name) === norm(name)) : undefined;
export function planTeam(data: Data, plan: Plan) {
  const id = plan.attendance?.team ?? plan.teamId;
  if (id !== undefined) return data.teams?.find(team => team.id === id);
  const team = findTeam(data.teams ?? [], plan.team);
  return team && sameGroup(data, plan, { team: team.name, teamId: team.id })
    ? team : undefined;
}

export function selectTeam(plan: Plan, team: Team): Plan {
  return {
    ...plan, team: team.name, teamId: team.id, age: team.age,
    players: team.players.length || plan.players,
    attendance: plan.attendance?.team === team.id ? plan.attendance : undefined,
  };
}

export function unavailableTeam(data: Data, plan: Plan) {
  return !planTeam(data, plan) && !!(plan.attendance || plan.teamId ||
    findTeam(data.teams ?? [], plan.team) || data.retiredTeamNames?.includes(norm(plan.team)));
}

/** One player per line; commas work too, since lists get pasted from chats. */
export const readNames = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((s) =>
      s
        .replace(/^\s*\d+[.)]\s+/, "")
        .trim()
        .slice(0, 40),
    )
    .filter(Boolean);
export const newPlayers = (text: string) =>
  readNames(text).map((name) => ({ id: uid(), name, added: today() }));
/** Everyone is here until the coach says otherwise. */
export function rollFor(team: Team, plan: Plan): Attendance {
  const a = plan.attendance;
  const known = new Set(team.players.map((x) => x.id));
  return a?.team === team.id
    ? {
        ...a,
        here: a.here.filter((id) => known.has(id)),
        of: team.players.length,
      }
    : {
        team: team.id,
        here: [...known],
        of: team.players.length,
        guests: 0,
      };
}
export const present = (a: Attendance) => a.here.length + a.guests;
/** Marked sessions of a team, and how many of them each player attended.
    Sessions before a player joined do not count against them. */
export function turnout(team: Team, log: Data["log"]) {
  const marked = log
    .filter((e) => e.attendance?.team === team.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    sessions: marked.length,
    average: marked.length
      ? Math.round(
          (10 * marked.reduce((n, e) => n + e.attendance!.here.length, 0)) /
            marked.length,
        ) / 10
      : 0,
    last: marked.at(-1)?.date ?? "",
    players: team.players.map((x) => {
      const first = marked.findIndex(
        (e) =>
          e.attendance!.here.includes(x.id) || (x.added && e.date >= x.added),
      );
      const since = first < 0 ? [] : marked.slice(first);
      return {
        ...x,
        of: since.length,
        came: since.filter((e) => e.attendance!.here.includes(x.id)).length,
      };
    }),
  };
}
/** Renames a team in plans still ahead; completed sessions stay as they were. */
export function renameTeam(data: Data, id: string, name: string) {
  const old = data.teams?.find((g) => g.id === id);
  if (!old) return {};
  const move = (q: Plan) =>
    planTeam(data, q)?.id === id ? { ...q, teamId: id, team: name } : q;
  return {
    retiredTeamNames: [...new Set([...(data.retiredTeamNames ?? []), norm(old.name)])],
    teams: data.teams!.map((g) => (g.id === id ? { ...g, name } : g)),
    plans: data.plans.map(move),
    draft: move(data.draft),
  };
}
/** Drills on the same theme that leave fewer players waiting than this one. */
export function better(d: Drill, p: Plan, list: Drill[], limit = 2) {
  const now = d.size > p.players ? p.players : issues(d, p).spare;
  if (!now) return [];
  const used = new Set(
    p.blocks.flatMap((b) => (b.exercise ? [family(b.exercise)] : [])),
  );
  const ranked = list
    .filter(
      (a) =>
        a.topic === d.topic &&
        suits(a, p.age) &&
        a.size <= p.players &&
        p.players % a.size < now &&
        !drillEquipment(a, p).lack.length &&
        !used.has(family(a)),
    )
    .sort(
      (a, b) =>
        (p.players % a.size) - (p.players % b.size) ||
        Math.abs(a.level - d.level) - Math.abs(b.level - d.level) ||
        b.size - a.size,
    );
  const seen = new Set<string>();
  return ranked
    .filter((a) => !seen.has(family(a)) && seen.add(family(a)))
    .slice(0, limit);
}
