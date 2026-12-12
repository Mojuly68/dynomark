// How well two climbers fit as partners. Pure functions, no imports at run time, so tools/test_partners.mjs
// can load this file straight into Node. Weights live in one object and can be changed later.
import type { Climber, Day, MatchPart, PartnerProfile, TimeOfDay } from './model';

/** How far two climbers can be and still score place points (km). Same as DEFAULT_RADIUS_KM in model.ts. */
const REACH_KM = 25;
export const WEIGHTS: Record<MatchPart, number> = { grades: 35, place: 30, availability: 20, style: 15 };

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
  // Route grades: 5 steps apart = no match. Boulders: 3 V grades apart. Both count when both climbers share them.
  let route = near(me.route?.comfy, them.route?.comfy, 5);
  let boulder = near(me.boulder?.comfy, them.boulder?.comfy, 3);
  if (route != null && (me.route?.lo != null || me.route?.hi != null) && inRange(them.route?.comfy, me.route?.lo, me.route?.hi)) route = Math.min(1, route + 0.15);
  if (boulder != null && (me.boulder?.lo != null || me.boulder?.hi != null) && inRange(them.boulder?.comfy, me.boulder?.lo, me.boulder?.hi)) boulder = Math.min(1, boulder + 0.15);
  const use = [route, boulder].filter((x): x is number => x != null);
  if (!use.length) return null;
  if (route != null && route >= 0.75) why.push('Similar route grades');
  if (boulder != null && boulder >= 0.66) why.push('Similar bouldering grades');
  return use.reduce((a, b) => a + b, 0) / use.length;
}

function place(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, km: number | undefined, why: string[]): number | null {
  const ids = (p: Partial<PartnerProfile>) => [p.gyms?.primary, ...(p.gyms?.secondary ?? [])].filter(Boolean).map((g) => g!.id);
  if (me.gyms?.primary && them.gyms?.primary && me.gyms.primary.id === them.gyms.primary.id) { why.push('Same gym: ' + me.gyms.primary.name); return 1; }
  const shared = overlap(ids(me), ids(them));
  if (shared.length) { why.push('Climbs at a gym you go to'); return 0.85; }
  if (km == null) return ids(me).length && ids(them).length ? 0.2 : null;
  const reach = REACH_KM;
  if (km > reach) return 0;
  if (km <= reach / 3) why.push('Close by');
  return 0.3 + 0.5 * (1 - km / reach);
}

/** The times someone can climb on a given day: weekends have their own times when set. */
function timesOn(a: NonNullable<PartnerProfile['availability']>, d: Day): TimeOfDay[] {
  const set = (d === 'sat' || d === 'sun') && a.weekend?.length ? a.weekend : a.times;
  return !set.length || set.includes('flexible') ? TIME_ALL : set;
}
function slots(p: Partial<PartnerProfile>) {
  const a = p.availability;
  if (!a || (!a.days.length && !a.times.length && !a.weekend?.length)) return null;
  const days = a.days.length ? a.days : DAY_ALL;
  return days.flatMap((d) => timesOn(a, d).map((t) => d + ':' + t));
}
function availability(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const a = slots(me), b = slots(them);
  if (!a || !b) return null;
  const both = overlap(a, b);
  let s = both.length / Math.min(a.length, b.length);
  if (both.length) {
    const weekday = both.some((x) => !x.startsWith('sat') && !x.startsWith('sun')), weekend = both.some((x) => x.startsWith('sat') || x.startsWith('sun'));
    const evening = both.some((x) => x.endsWith('evening'));
    why.push('Both free ' + (weekday && evening ? 'weekday evenings' : weekend && !weekday ? 'at weekends' : 'at the same times'));
  }
  return Math.min(1, s);
}

function style(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, why: string[]): number | null {
  const j = jaccard(me.style?.approach, them.style?.approach);
  if (j == null) return null;
  if (overlap(me.style?.approach, them.style?.approach).length) why.push('Similar climbing approach');
  return Math.min(1, j * 1.5);
}

/** Compatibility of `them` for `me`, from `me`'s side (priorities are mine). */
export function match(me: Partial<PartnerProfile>, them: Partial<PartnerProfile>, km?: number, weights = WEIGHTS): Match {
  const why: Record<MatchPart, string[]> = { grades: [], place: [], availability: [], style: [] };
  const dist = km ?? kmBetween(me.near, them.near);
  const parts: Record<MatchPart, number | null> = {
    place: place(me, them, dist, why.place),
    grades: grades(me, them, why.grades),
    availability: availability(me, them, why.availability),
    style: style(me, them, why.style),
  };
  let total = 0, have = 0, missing = 0;
  const w = (k: MatchPart) => weights[k];
  (Object.keys(parts) as MatchPart[]).forEach((k) => {
    const v = parts[k];
    if (v == null) { missing += weights[k]; return; }
    total += v * w(k); have += w(k);
  });
  // Parts nobody filled in don't count either way; the score is over what both shared.
  const pct = have ? Math.round((total / have) * 100) : 0;
  const order = (Object.keys(parts) as MatchPart[]).filter((k) => parts[k] != null).sort((a, b) => (parts[b]! * w(b)) - (parts[a]! * w(a)));
  const reasons = order.flatMap((k) => why[k]).slice(0, 5);
  return { pct, reasons, parts, limited: missing >= 50 || have === 0 };
}

// ---------------------------------------------------------------------------
// Filters and sorting in Find.
// ---------------------------------------------------------------------------
export type SortBy = 'match' | 'distance' | 'gym' | 'grades' | 'active';
export interface Filters {
  maxKm?: number;
  city?: string;
  gymId?: string;
  routeLo?: number; routeHi?: number;
  boulderLo?: number; boulderHi?: number;
  days: Day[];
  times: TimeOfDay[];
  /** Times on Saturday or Sunday. */
  weekend: TimeOfDay[];
  sort: SortBy;
}
export const noFilters = (): Filters => ({ days: [], times: [], weekend: [], sort: 'match' });
export const filterCount = (f: Filters) => [f.maxKm, f.city, f.gymId, f.routeLo, f.routeHi, f.boulderLo, f.boulderHi].filter((x) => x != null && x !== '').length
  + [f.days, f.times, f.weekend].filter((a) => a.length).length;

/** Does `c` pass the filters? */
export function passes(c: Climber, f: Filters): boolean {
  const p = c.p;
  if (f.maxKm != null && (c.km == null || c.km > f.maxKm)) return false;
  if (f.city && !(p.about?.city ?? '').toLowerCase().includes(f.city.trim().toLowerCase())) return false;
  if (f.gymId && ![p.gyms?.primary, ...(p.gyms?.secondary ?? [])].some((g) => g?.id === f.gymId)) return false;
  const rg = p.route?.comfy, bg = p.boulder?.comfy;
  if ((f.routeLo != null || f.routeHi != null) && !inRange(rg, f.routeLo, f.routeHi)) return false;
  if ((f.boulderLo != null || f.boulderHi != null) && !inRange(bg, f.boulderLo, f.boulderHi)) return false;
  if (f.days.length && !(p.availability?.days ?? []).some((d) => f.days.includes(d))) return false;
  if (f.times.length && !(p.availability?.times ?? []).some((t) => t === 'flexible' || f.times.includes(t))) return false;
  if (f.weekend.length) {
    const a = p.availability;
    const days = (a?.days ?? []).filter((d) => d === 'sat' || d === 'sun');
    if (!a || !days.length || !days.some((d) => timesOn(a, d).some((t) => f.weekend.includes(t)))) return false;
  }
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
