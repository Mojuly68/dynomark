// Session plans: a target list for today, built from the climber's own working grade (lib/warmup.ts).
import type { Climb, ClimbType, PlanItem, PlanKind, Project, SessionPlan } from '../types';
import { gradeLabel } from './grades';
import { maxGradeIdx, warmupLadder } from './warmup';

export const PLAN_KINDS: { id: PlanKind; label: string; note: string }[] = [
  { id: 'project', label: 'Project day', note: 'Warm up, a few good tries on one climb, stop while fresh' },
  { id: 'hard', label: 'Try-hard day', note: 'Short list at and just above your grade, long rests' },
  { id: 'volume', label: 'Volume day', note: 'Many climbs below your limit' },
  { id: 'easy', label: 'Easy day', note: 'Light mileage, nothing near your limit' },
];
export const planLabel = (k: PlanKind) => PLAN_KINDS.find((x) => x.id === k)?.label ?? 'Plan';

/** `base` = working grade. Project days use the project's own grade for the warm-up when it has one. */
export function buildPlan(kind: PlanKind, type: ClimbType, base: number, project?: Project): SessionPlan {
  const max = maxGradeIdx(type), b = type === 'boulder';
  const at = (off: number) => Math.max(0, Math.min(max, base + off));
  const items: PlanItem[] = [];
  const push = (it: Omit<PlanItem, 'id'>) => {
    // Near the bottom of the scale two steps can land on one grade: they become one.
    const same = items.find((x) => x.match === it.match && x.idx === it.idx && !!x.warmup === !!it.warmup && it.match === 'grade');
    if (same) same.count += it.count; else items.push({ ...it, id: String(items.length) });
  };
  const warm = (target: number) => warmupLadder(type, target).forEach((s) => push({ match: 'grade', idx: s.idx, count: s.count, warmup: true, note: 'Warm-up' }));
  if (kind === 'project') {
    warm(Math.min(base, project?.gradeIdx == null ? base : Math.round(project.gradeIdx)));
    if (project) push({ match: 'project', projectId: project.id, idx: project.gradeIdx == null ? at(0) : Math.round(project.gradeIdx), count: b ? 5 : 3, note: b ? 'Tries, resting 4 to 5 minutes between' : 'Tries, resting 15 to 20 minutes between' });
    else push({ match: 'grade', idx: at(1), count: b ? 5 : 3, note: b ? 'Tries, resting 4 to 5 minutes between' : 'Tries, resting 15 to 20 minutes between', tries: true });
    push({ match: 'upto', idx: at(b ? -3 : -5), count: 2, note: 'Easy climbs to finish' });
  } else if (kind === 'hard') {
    warm(base);
    push({ match: 'grade', idx: at(0), count: b ? 4 : 2, note: b ? 'Rest 3 minutes between' : 'Rest 10 to 15 minutes between' });
    push({ match: 'grade', idx: at(1), count: b ? 3 : 1, tries: true, note: 'Tries. Sends are a bonus' });
  } else if (kind === 'volume') {
    (b ? [[-4, 3], [-3, 5], [-2, 5], [-1, 3]] : [[-7, 1], [-4, 3], [-3, 2], [-2, 1]]).forEach(([o, n], i) => push({ match: 'grade', idx: at(o), count: n, warmup: i === 0 || undefined, note: i === 0 ? 'Warm-up' : b ? 'Rest about 2 minutes between' : 'Rest about 5 minutes between' }));
  } else {
    push({ match: 'upto', idx: at(b ? -3 : -6), count: b ? 8 : 4, note: 'Anything up to this grade. Move well, stop fresh' });
  }
  return { kind, type, base, items };
}

/** How many of each item the session's climbs fill. Each climb counts once, for the first item it fits. */
export function planProgress(plan: SessionPlan, climbs: Climb[]): Map<string, number> {
  const done = new Map<string, number>(plan.items.map((i) => [i.id, 0]));
  const units = (i: PlanItem, c: Climb) => (i.match === 'project' || i.tries ? c.attempts : 1);
  for (const c of climbs.filter((x) => x.type === plan.type).sort((a, b) => a.at.localeCompare(b.at))) {
    const g = c.gradeIdx == null ? null : Math.round(c.gradeIdx);
    const fits = (i: PlanItem) => (i.match === 'project' ? c.projectId === i.projectId : c.projectId && plan.items.some((x) => x.projectId === c.projectId) ? false : g == null ? false : i.match === 'upto' ? g <= i.idx : g === i.idx && !!c.warmup === !!i.warmup);
    const open = plan.items.filter((i) => fits(i) && done.get(i.id)! < i.count);
    // A warm-up-grade climb logged without the warm-up switch still counts for that step.
    const loose = plan.items.filter((i) => i.match === 'grade' && i.warmup && g === i.idx && !c.projectId && done.get(i.id)! < i.count);
    const hit = open[0] ?? loose[0];
    if (hit) done.set(hit.id, Math.min(hit.count, done.get(hit.id)! + units(hit, c)));
  }
  return done;
}

export function itemLabel(i: PlanItem, type: ClimbType, projectName?: string) {
  if (i.match === 'project') return projectName ?? 'Project';
  return (i.match === 'upto' ? 'Up to ' : '') + gradeLabel(type, i.idx);
}
export const planTotal = (p: SessionPlan) => p.items.reduce((n, i) => n + i.count, 0);
