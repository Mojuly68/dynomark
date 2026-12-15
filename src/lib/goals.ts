// Goals the climber sets for themself. Progress always comes from the log.
import type { AppData, ClimbType, Goal } from '../types';
import { gradeLabel, gradesFor, isSend } from './grades';
import { addDays, dayKey, fmtDayYear, startOfWeek } from './dates';

export interface GoalView { title: string; detail: string; pct: number; reached: boolean; overdue: boolean }

const plural = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's');
const endOf = (g: Goal) => (g.by ? new Date(g.by + 'T23:59:59') : null);

export function goalView(g: Goal, d: AppData, now = new Date()): GoalView {
  const end = endOf(g), overdue = !!end && now > end && !g.doneAt;
  const due = g.by ? ' by ' + fmtDayYear(g.by + 'T12:00:00') : '';
  const left = end && !overdue ? Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000)) : null;
  const time = g.doneAt ? 'Reached ' + fmtDayYear(g.doneAt) : overdue ? 'The date has passed' : left != null ? (left <= 1 ? 'Last day' : plural(left, 'day') + ' left') : '';
  const since = Date.parse(g.createdAt), inTime = (iso: string) => Date.parse(iso) >= since && (!end || Date.parse(iso) <= end.getTime());
  const join = (...x: string[]) => x.filter(Boolean).join(' · ');
  if (g.kind === 'grade') {
    const type = g.type ?? 'boulder', target = g.idx ?? 0;
    const sends = d.climbs.filter((c) => c.type === type && isSend(c.outcome) && !c.warmup && c.gradeIdx != null);
    const hit = sends.some((c) => Math.round(c.gradeIdx!) >= target && inTime(c.at));
    const best = sends.filter((c) => Date.parse(c.at) > now.getTime() - 365 * 86400000).reduce<number | null>((m, c) => Math.max(m ?? -1, Math.round(c.gradeIdx!)), null);
    const pct = hit || g.doneAt ? 100 : best == null ? 0 : Math.max(0, Math.min(95, 100 - (target - best) * (type === 'boulder' ? 22 : 12)));
    return { title: 'Send ' + gradeLabel(type, target) + due, detail: join(hit || g.doneAt ? '' : best == null ? 'No ' + type + ' sends yet' : 'Best this past year: ' + gradeLabel(type, best), time), pct, reached: hit, overdue };
  }
  if (g.kind === 'project') {
    const p = d.projects.find((x) => x.id === g.projectId);
    const best = p ? Math.max(0, ...p.attempts.map((a) => a.highPoint)) : 0, hit = p?.status === 'sent' && !!p.sentAt && inTime(p.sentAt);
    return { title: 'Send ' + (p?.name ?? g.name ?? 'the project') + due, detail: join(!p ? 'This project was deleted' : hit ? '' : 'High point ' + best + '%', time), pct: hit || g.doneAt ? 100 : Math.min(95, best), reached: hit, overdue };
  }
  if (g.kind === 'sends') {
    const n = d.climbs.filter((c) => isSend(c.outcome) && inTime(c.at)).length, target = Math.max(1, g.target ?? 1);
    return { title: plural(target, 'send') + due, detail: join(Math.min(n, target) + ' of ' + target, time), pct: Math.min(100, (n / target) * 100), reached: n >= target, overdue };
  }
  // Sessions a week: keeps going, week after week.
  const target = Math.max(1, g.target ?? 2), week = startOfWeek(now);
  const count = (from: Date) => d.sessions.filter((s) => { const t = new Date(s.startedAt); return t >= from && t < addDays(from, 7); }).length;
  const n = count(week);
  let run = n >= target ? 1 : 0;
  for (let w = addDays(week, -7); addDays(w, 7).getTime() > since && count(w) >= target; w = addDays(w, -7)) run++;
  return { title: plural(target, 'session') + ' a week', detail: join(Math.min(n, target) + ' of ' + target + ' this week', run > 1 ? run + ' weeks in a row' : ''), pct: Math.min(100, (n / target) * 100), reached: false, overdue: false };
}

/** Goals reached since they were last looked at, marked done. */
export function markReached(d: AppData, now = new Date()): { data: AppData; reached: Goal[] } {
  const reached = (d.goals ?? []).filter((g) => !g.doneAt && goalView(g, d, now).reached);
  if (!reached.length) return { data: d, reached };
  const ids = new Set(reached.map((g) => g.id));
  return { data: { ...d, goals: d.goals!.map((g) => (ids.has(g.id) ? { ...g, doneAt: now.toISOString() } : g)) }, reached };
}

export const activeGoals = (d: AppData) => (d.goals ?? []).filter((g) => !g.doneAt);
export const defaultBy = (now = new Date()) => dayKey(addDays(now, 90));

/** A goal the log points to. `why` is the fact it comes from, never advice. */
export interface GoalIdea { key: string; goal: Omit<Goal, 'id' | 'createdAt'>; title: string; why: string }

/**
 * Up to three goals read from the log: the next grade, the usual number of sessions a week, the closest project.
 * Nothing for an empty log, and nothing an active goal already covers. They have no date: the climber adds one if they want.
 */
export function suggestGoals(d: AppData, now = new Date()): GoalIdea[] {
  const active = activeGoals(d), t0 = now.getTime(), out: GoalIdea[] = [];
  const idea = (key: string, goal: GoalIdea['goal'], why: string) => out.push({ key, goal, why, title: goalView({ ...goal, id: key, createdAt: now.toISOString() }, d, now).title });

  // The next grade up from the best send of the past year. The discipline climbed more comes first.
  const sends = d.climbs.filter((c) => isSend(c.outcome) && !c.warmup && c.gradeIdx != null && Date.parse(c.at) > t0 - 365 * 86400000 && Date.parse(c.at) <= t0);
  const count = (t: ClimbType) => sends.filter((c) => c.type === t).length;
  const grades: { key: string; goal: GoalIdea['goal']; why: string }[] = [];
  for (const t of (count('route') > count('boulder') ? ['route', 'boulder'] : ['boulder', 'route']) as ClimbType[]) {
    if (!count(t) || active.some((g) => g.kind === 'grade' && (g.type ?? 'boulder') === t)) continue;
    const best = Math.max(...sends.filter((c) => c.type === t).map((c) => Math.round(c.gradeIdx!))), max = gradesFor(t).length - 1;
    // Some grade systems show two steps of the scale under one name: go on to the next name.
    let target = best + 1;
    while (target <= max && gradeLabel(t, target) === gradeLabel(t, best)) target++;
    if (target <= max) grades.push({ key: 'grade-' + t, goal: { kind: 'grade', type: t, idx: target }, why: 'One above your best this past year, ' + gradeLabel(t, best) });
  }
  if (grades[0]) idea(grades[0].key, grades[0].goal, grades[0].why);

  // Sessions a week, from the last 8 weeks.
  if (!active.some((g) => g.kind === 'weekly')) {
    const n = d.sessions.filter((s) => { const at = Date.parse(s.startedAt); return at > t0 - 56 * 86400000 && at <= t0; }).length, avg = n / 8;
    if (n > 0) idea('weekly', { kind: 'weekly', target: Math.max(1, Math.min(5, Math.ceil(avg - 0.05))) }, 'You’ve averaged ' + avg.toFixed(1) + ' a week over the last 8 weeks');
  }

  // The active project with the highest point so far.
  const high = (p: AppData['projects'][number]) => Math.max(0, ...p.attempts.map((a) => a.highPoint));
  const project = d.projects.filter((p) => p.status === 'active' && !active.some((g) => g.kind === 'project' && g.projectId === p.id)).sort((a, b) => high(b) - high(a) || b.startedAt.localeCompare(a.startedAt))[0];
  if (project) idea('project-' + project.id, { kind: 'project', projectId: project.id, name: project.name, type: project.type }, project.attempts.length ? 'Your closest project: high point ' + high(project) + '%' : 'An active project with no tries logged yet');

  if (grades[1]) idea(grades[1].key, grades[1].goal, grades[1].why);
  return out.slice(0, 3);
}
