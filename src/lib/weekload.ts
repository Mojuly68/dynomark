// Training load: how this week compares with the climber's own usual week. A volume count from the log, nothing medical.
import type { AppData, Climb, ClimbType } from '../types';
import { addDays, startOfDay } from './dates';
import { isSend } from './grades';

/** One climb: tries, worth more near the climber's level and less when easy or a warm-up. */
export function climbLoad(c: Climb, base: Record<ClimbType, number | null>) {
  const b = base[c.type];
  const k = c.gradeIdx == null || b == null ? 1 : Math.max(0.4, Math.min(1.5, 1 + (c.gradeIdx - b) * (c.type === 'boulder' ? 0.15 : 0.08)));
  return Math.min(c.attempts, 15) * k * (c.type === 'route' ? 2 : 1) * (c.warmup ? 0.5 : 1);
}

/** The climber's level for weighing: upper-middle of what they sent in the last 120 days. */
function level(climbs: Climb[], type: ClimbType, now: Date) {
  const since = now.getTime() - 120 * 86400000;
  const s = climbs.filter((c) => c.type === type && isSend(c.outcome) && !c.warmup && c.gradeIdx != null && Date.parse(c.at) > since).map((c) => c.gradeIdx!).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length * 0.75)] : null;
}

export interface WeekLoad { now: number; usual: number | null; ratio: number | null; weeks: { label: string; load: number; current: boolean }[]; word: string; note: string }

export function weekLoad(d: AppData, now = new Date()): WeekLoad {
  const base = { boulder: level(d.climbs, 'boulder', now), route: level(d.climbs, 'route', now) };
  const end = addDays(startOfDay(now), 1);
  const bins = Array.from({ length: 8 }, () => 0);
  const bin = (iso: string) => { const t = Date.parse(iso); if (t >= end.getTime()) return -1; const days = Math.floor((end.getTime() - t) / 86400000); return Math.floor(days / 7); };
  for (const c of d.climbs) { const b = bin(c.at); if (b >= 0 && b < 8) bins[b] += climbLoad(c, base); }
  for (const t of d.training) {
    if (!t.endedAt) continue;
    const b = bin(t.startedAt);
    if (b >= 0 && b < 8) bins[b] += t.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0) * 1.2;
  }
  // Usual = the four weeks before this one, once at least three of them have something in them.
  const prior = bins.slice(1, 5);
  const usual = prior.filter((x) => x > 0).length >= 3 ? prior.reduce((a, b) => a + b, 0) / 4 : null;
  const ratio = usual ? bins[0] / usual : null;
  const p = ratio == null ? 0 : Math.round(Math.abs(ratio - 1) * 100);
  const [word, note] = ratio == null ? ['Not enough weeks yet', 'After three weeks of logging, this compares each week with your usual.']
    : ratio < 0.75 ? ['Lighter than usual', p + '% below your usual week so far.']
    : ratio <= 1.25 ? ['About your usual', 'Within a quarter of your usual week.']
    : ratio <= 1.5 ? ['More than usual', p + '% above your usual week.']
    : ['A big jump', p + '% above your usual week. Worth knowing when you plan the next session.'];
  const weeks = bins.map((load, i) => { const s = addDays(end, -7 * (i + 1)); return { label: s.getDate() + '/' + (s.getMonth() + 1), load: Math.round(load), current: i === 0 }; }).reverse();
  return { now: Math.round(bins[0]), usual: usual == null ? null : Math.round(usual), ratio, weeks, word, note };
}
