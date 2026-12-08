// How well two climbers fit as partners. Pure functions, no imports at run time, so tools/test_partners.mjs
// can load this file straight into Node. Weights live in one object and can be changed later.
import type { Climber, Day, Discipline, Level, MatchPart, PartnerProfile, TimeOfDay } from './model';

export const WEIGHTS: Record<MatchPart, number> = { grades: 25, place: 25, availability: 20, style: 15, experience: 10, goals: 5 };

export interface Match {
  /** 0–100, rounded. */
  pct: number;
  /** Why they fit, best first. */
  reasons: string[];
  /** Points per part, 0–1, or null when one side hasn't filled it in. */
  parts: Record<MatchPart, number | null>;
  /** Too little filled in on one side to trust the number. */
  limited: boolean;
}

/** A requirement one side has that the other doesn't meet. Such climbers are left out of Find, whatever the score. */
export function unmet(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>): string | null {
  const check = (needs: Partial<PartnerProfile>['needs'], other: Partial<PartnerProfile>['belay']): string | null => {
    const b = other ?? {};
    for (const n of needs ?? []) {
      if (n === 'lead-belay' && !b['lead-belay']) return 'lead belay';
      if (n === 'tr-belay' && !b['tr-belay'] && !b['lead-belay']) return 'top-rope belay';
      if (n === 'certified' && b['lead-belay'] !== 'gym' && b['tr-belay'] !== 'gym') return 'a gym-checked belay';
    }
    return null;
  };
  const mine = check(me.needs, them.belay);
  if (mine) return 'They haven’t listed ' + mine;
  const theirs = check(them.needs, me.belay);
  if (theirs) return 'They’re looking for ' + theirs;
  return null;
}

const LEVEL_N: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2, expert: 3 };
const ROPE: Discipline[] = ['in-sport', 'in-toprope', 'in-lead', 'out-sport', 'trad', 'multipitch', 'crack', 'alpine'];
const BOULDER: Discipline[] = ['in-boulder', 'out-boulder'];
const DAY_ALL: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const TIME_ALL: TimeOfDay[] = ['early', 'morning', 'afternoon', 'evening'];

const jaccard = <T,>(a: T[] = [], b: T[] = []) => {
  if (!a.length || !b.length) return null;
  const sa = new Set(a), sb = new Set(b);
  let both = 0;
  sa.forEach((x) => { if (sb.has(x)) both++; });
  return both / new Set([...a, ...b]).size;
};
const overlap = <T,>(a: T[] = [], b: T[] = []) => a.filter((x) => b.includes(x));
const kmBetween = (a?: { lat: number; lng: number }, b?: { lat: number; lng: number }) => {
  if (!a || !b) return undefined;
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

/** How close two grades are: 1 at the same grade, 0 at `span` steps apart or more. */
const near = (a: number | undefined, b: number | undefined, span: number) => (a == null || b == null ? null : Math.max(0, 1 - Math.abs(a - b) / span));
const inRange = (g: number | undefined, lo?: number, hi?: number) => g != null && (lo == null || g >= lo) && (hi == null || g <= hi);

function grades(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const wantsRope = (me.disciplines ?? []).some((d) => ROPE.includes(d));
  const wantsBoulder = (me.disciplines ?? []).some((d) => BOULDER.includes(d));
  // Route grades: 4 letter grades apart = no match. Boulders: 3 V grades apart.
  let route = near(me.route?.comfy, them.route?.comfy, 5);
  let boulder = near(me.boulder?.comfy, them.boulder?.comfy, 3);
  if (route != null && (me.route?.lo != null || me.route?.hi != null) && inRange(them.route?.comfy, me.route?.lo, me.route?.hi)) route = Math.min(1, route + 0.15);
  if (boulder != null && (me.boulder?.lo != null || me.boulder?.hi != null) && inRange(them.boulder?.comfy, me.boulder?.lo, me.boulder?.hi)) boulder = Math.min(1, boulder + 0.15);
  const use: number[] = [];
  if ((wantsRope || !wantsBoulder) && route != null) use.push(route);
  if ((wantsBoulder || !wantsRope) && boulder != null) use.push(boulder);
  if (!use.length) return null;
  if (route != null && route >= 0.75 && (wantsRope || !wantsBoulder)) why.push('Similar route grades');
  if (boulder != null && boulder >= 0.66 && (wantsBoulder || !wantsRope)) why.push('Similar bouldering grades');
  return use.reduce((a, b) => a + b, 0) / use.length;
}

function place(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, km: number | undefined, why: string[]): number | null {
  const ids = (p: Partial<PartnerProfile>) => [p.gyms?.primary, ...(p.gyms?.secondary ?? []), ...(p.gyms?.willing ?? [])].filter(Boolean).map((g) => g!.id);
  if (me.gyms?.primary && them.gyms?.primary && me.gyms.primary.id === them.gyms.primary.id) { why.push('Same gym: ' + me.gyms.primary.name); return 1; }
  const shared = overlap(ids(me), ids(them));
  if (shared.length) { why.push('Climbs at a gym you go to'); return 0.85; }
  if (km == null) return ids(me).length && ids(them).length ? 0.2 : null;
  const reach = Math.min(me.gyms?.radius ?? 25, them.gyms?.radius ?? 25); // radii are in km
  if (km > reach) return 0;
  if (km <= reach / 3) why.push('Close by');
  return 0.3 + 0.5 * (1 - km / reach);
}

function slots(p: Partial<PartnerProfile>) {
  const a = p.availability;
  if (!a || (!a.days.length && !a.times.length)) return null;
  const days = a.days.length ? a.days : DAY_ALL;
  const times = !a.times.length || a.times.includes('flexible') ? TIME_ALL : a.times.filter((t) => t !== 'flexible');
  return days.flatMap((d) => times.map((t) => d + ':' + t));
}
function availability(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const a = slots(me), b = slots(them);
  if (!a || !b) return null;
  const both = overlap(a, b);
  let s = both.length / Math.min(a.length, b.length);
  if (them.availability?.status === 'not-looking') s *= 0.3;
  if (both.length) {
    const weekday = both.some((x) => !x.startsWith('sat') && !x.startsWith('sun')), weekend = both.some((x) => x.startsWith('sat') || x.startsWith('sun'));
    const evening = both.some((x) => x.endsWith('evening'));
    why.push('Both free ' + (weekday && evening ? 'weekday evenings' : weekend && !weekday ? 'at weekends' : 'at the same times'));
  }
  return Math.min(1, s);
}

function style(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const d = jaccard(me.disciplines, them.disciplines);
  const ways = jaccard([...(me.style?.approach ?? []), ...(me.style?.session ?? [])], [...(them.style?.approach ?? []), ...(them.style?.session ?? [])]);
  if (d == null && ways == null) return null;
  const sharedD = overlap(me.disciplines, them.disciplines);
  if (sharedD.length) why.push('Both into ' + (sharedD.some((x) => BOULDER.includes(x)) && sharedD.some((x) => ROPE.includes(x)) ? 'routes and bouldering' : sharedD.some((x) => BOULDER.includes(x)) ? 'bouldering' : 'rope climbing'));
  // Disciplines matter more than how a session runs. Clashing beta preferences count against.
  const clash = (me.style?.session?.includes('no-beta') && them.style?.session?.includes('share-beta')) || (me.style?.session?.includes('share-beta') && them.style?.session?.includes('no-beta'));
  const dd = d == null ? null : Math.min(1, d * 1.5), ww = ways == null ? null : Math.min(1, ways * 2);
  const base = dd == null ? ww! : ww == null ? dd : dd * 0.7 + ww * 0.3;
  return Math.max(0, Math.min(1, base - (clash ? 0.2 : 0)));
}

function experience(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const a = me.experience, b = them.experience;
  const la = a?.level != null ? LEVEL_N[a.level] : undefined, lb = b?.level != null ? LEVEL_N[b.level] : undefined;
  if (la == null && lb == null && a?.years == null && b?.years == null) return null;
  const diff = la != null && lb != null ? lb - la : a?.years != null && b?.years != null ? Math.sign(b.years - a.years) * Math.min(3, Math.abs(b.years - a.years) / 3) : null;
  if (diff == null) return null;
  const wants = me.style?.partner ?? [];
  let s: number;
  if (wants.includes('stronger') && diff > 0) s = 1;
  else if (wants.includes('newer') && diff < 0) s = 1;
  else s = Math.max(0, 1 - Math.abs(diff) / 2);
  if (me.openness?.includes('prefer-experienced') && diff < 0) s *= 0.6;
  if (them.openness?.includes('prefer-experienced') && diff > 0) s *= 0.6;
  // They're more experienced and say beginners are welcome.
  if (diff > 0 && them.openness?.includes('beginners-ok')) s = Math.max(s, 0.6);
  if (s >= 0.75) why.push(diff === 0 ? 'Similar experience' : diff > 0 ? 'More experienced' : 'Newer to climbing');
  return s;
}

function goals(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const j = jaccard(me.goals?.list, them.goals?.list);
  if (j == null) return null;
  if (j >= 0.3) why.push('Similar goals');
  return Math.min(1, j * 2);
}

/** Compatibility of `them` for `me`, from `me`'s side (priorities are mine). */
export function match(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, km?: number, weights = WEIGHTS): Match {
  const why: Record<MatchPart, string[]> = { grades: [], place: [], availability: [], style: [], experience: [], goals: [] };
  const dist = km ?? kmBetween(me.near, them.near);
  const parts: Record<MatchPart, number | null> = {
    place: place(me, them, dist, why.place),
    grades: grades(me, them, why.grades),
    availability: availability(me, them, why.availability),
    style: style(me, them, why.style),
    experience: experience(me, them, why.experience),
    goals: goals(me, them, why.goals),
  };
  let total = 0, have = 0, missing = 0;
  const w = (k: MatchPart) => weights[k] * (me.priority?.[k] ?? 1);
  (Object.keys(parts) as MatchPart[]).forEach((k) => {
    const v = parts[k];
    if (v == null) { missing += weights[k]; return; }
    total += v * w(k); have += w(k);
  });
  // Parts nobody filled in don't count either way; the score is over what both shared.
  const pct = have ? Math.round((total / have) * 100) : 0;
  const order = (Object.keys(parts) as MatchPart[]).filter((k) => parts[k] != null).sort((a, b) => (parts[b]! * w(b)) - (parts[a]! * w(a)));
  const reasons = order.flatMap((k) => why[k]).slice(0, 5);
  return { pct, reasons, parts, limited: missing >= 40 || have === 0 };
}

// ---------------------------------------------------------------------------
// Filters and sorting in Find.
// ---------------------------------------------------------------------------
export type PartnerType = 'similar' | 'stronger' | 'beginner-friendly' | 'regular' | 'casual' | 'training';
export type SortBy = 'match' | 'distance' | 'gym' | 'grades' | 'active';
export interface Filters {
  maxKm?: number;
  city?: string;
  gymId?: string;
  disciplines: Discipline[];
  where?: 'indoor' | 'outdoor';
  routeLo?: number; routeHi?: number;
  boulderLo?: number; boulderHi?: number;
  minYears?: number;
  levels: Level[];
  days: Day[];
  times: TimeOfDay[];
  frequency: string[];
  type?: PartnerType;
  needs: ('tr-belay' | 'lead-belay' | 'certified')[];
  sort: SortBy;
}
export const noFilters = (): Filters => ({ disciplines: [], levels: [], days: [], times: [], frequency: [], needs: [], sort: 'match' });
export const filterCount = (f: Filters) => [f.maxKm, f.city, f.gymId, f.where, f.routeLo, f.routeHi, f.boulderLo, f.boulderHi, f.minYears, f.type].filter((x) => x != null && x !== '').length
  + [f.disciplines, f.levels, f.days, f.times, f.frequency, f.needs].filter((a) => a.length).length;

const OUTDOOR: Discipline[] = ['out-boulder', 'out-sport', 'trad', 'multipitch', 'crack', 'alpine', 'ice'];

/** Does `c` pass the filters? Hard requirements (`needs`) are checked here too. */
export function passes(c: Climber, f: Filters, me: Partial<PartnerProfile>): boolean {
  const p = c.p;
  if (unmet({ ...me, needs: [...(me.needs ?? []), ...f.needs] }, p)) return false;
  if (f.maxKm != null && (c.km == null || c.km > f.maxKm)) return false;
  if (f.city && !(p.about?.city ?? '').toLowerCase().includes(f.city.trim().toLowerCase())) return false;
  if (f.gymId && ![p.gyms?.primary, ...(p.gyms?.secondary ?? []), ...(p.gyms?.willing ?? [])].some((g) => g?.id === f.gymId)) return false;
  if (f.disciplines.length && !f.disciplines.some((d) => p.disciplines?.includes(d))) return false;
  if (f.where === 'outdoor' && !(p.disciplines ?? []).some((d) => OUTDOOR.includes(d)) && p.where !== 'outdoor' && p.where !== 'both') return false;
  if (f.where === 'indoor' && p.where === 'outdoor') return false;
  const rg = p.route?.comfy, bg = p.boulder?.comfy;
  if ((f.routeLo != null || f.routeHi != null) && !inRange(rg, f.routeLo, f.routeHi)) return false;
  if ((f.boulderLo != null || f.boulderHi != null) && !inRange(bg, f.boulderLo, f.boulderHi)) return false;
  if (f.minYears != null && (p.experience?.years ?? -1) < f.minYears) return false;
  if (f.levels.length && !(p.experience?.level && f.levels.includes(p.experience.level))) return false;
  if (f.days.length && !(p.availability?.days ?? []).some((d) => f.days.includes(d))) return false;
  if (f.times.length && !(p.availability?.times ?? []).some((t) => t === 'flexible' || f.times.includes(t))) return false;
  if (f.frequency.length && !(p.availability?.frequency && f.frequency.includes(p.availability.frequency))) return false;
  if (f.type) {
    const ml = me.experience?.level != null ? LEVEL_N[me.experience.level] : null, tl = p.experience?.level != null ? LEVEL_N[p.experience.level] : null;
    if (f.type === 'similar' && (ml == null || tl == null || Math.abs(ml - tl) > 0)) return false;
    if (f.type === 'stronger' && (ml == null || tl == null || tl <= ml)) return false;
    if (f.type === 'beginner-friendly' && !p.openness?.includes('beginners-ok')) return false;
    if (f.type === 'regular' && p.availability?.status !== 'regular' && !p.goals?.list?.includes('partners')) return false;
    if (f.type === 'casual' && !p.style?.approach?.includes('social') && !p.style?.partner?.includes('easygoing')) return false;
    if (f.type === 'training' && !p.style?.approach?.includes('training') && !p.style?.session?.includes('structured')) return false;
  }
  if (p.availability?.status === 'not-looking') return false;
  return true;
}

export function sortClimbers(list: { c: Climber; m: Match }[], by: SortBy, me: Partial<PartnerProfile>) {
  const myGym = me.gyms?.primary?.id;
  const gradeGap = (c: Climber) => Math.min(
    me.route?.comfy != null && c.p.route?.comfy != null ? Math.abs(me.route.comfy - c.p.route.comfy) / 4 : 9,
    me.boulder?.comfy != null && c.p.boulder?.comfy != null ? Math.abs(me.boulder.comfy - c.p.boulder.comfy) / 3 : 9);
  const key: Record<SortBy, (x: { c: Climber; m: Match }) => number> = {
    match: (x) => -x.m.pct + (x.m.limited ? 30 : 0),
    distance: (x) => x.c.km ?? 1e6,
    gym: (x) => (myGym && [x.c.p.gyms?.primary, ...(x.c.p.gyms?.secondary ?? [])].some((g) => g?.id === myGym) ? 0 : 1) * 1000 - x.m.pct,
    grades: (x) => gradeGap(x.c) * 100 - x.m.pct / 100,
    active: (x) => x.c.activeDays ?? 999,
  };
  return [...list].sort((a, b) => key[by](a) - key[by](b));
}
