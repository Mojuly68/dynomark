import type { ClimbType, Outcome } from '../types';

export const BOULDER_GRADES = ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12+'];
export const ROUTE_GRADES = [
  '5.5', '5.6', '5.7', '5.8', '5.9',
  '5.10a', '5.10b', '5.10c', '5.10d',
  '5.11a', '5.11b', '5.11c', '5.11d',
  '5.12a', '5.12b', '5.12c', '5.12d',
  '5.13a', '5.13b', '5.13c', '5.13d',
  '5.14a', '5.14b', '5.14c', '5.14d',
  '5.15a+',
];

export const gradesFor = (t: ClimbType) => (t === 'boulder' ? BOULDER_GRADES : ROUTE_GRADES);

// ---------------------------------------------------------------------------
// Grade systems. Climbs are always stored on one scale (V for boulders, YDS for routes: the label and its
// index), and shown in the system the climber picked in Profile. Friends in Crew each see their own system.
// Routes: 6a/5.10a and up follow the conversion table in a European guidebook (France, UIAA, USA, Australia,
// Scandinavia); below 6a the usual published equivalents. Conversions between systems are never exact.
// ---------------------------------------------------------------------------
export type RouteSystem = 'yds' | 'french' | 'uiaa' | 'scand' | 'aus';
export type BoulderSystem = 'v' | 'font';

export const ROUTE_SYSTEMS: { id: RouteSystem; label: string; note: string }[] = [
  { id: 'yds', label: 'YDS (USA)', note: '5.10a, 5.11c, 5.12d' },
  { id: 'french', label: 'French', note: '6a, 6c+, 7b' },
  { id: 'uiaa', label: 'UIAA', note: 'VI+, VIII-, IX' },
  { id: 'scand', label: 'Scandinavian', note: '6-, 7+, 8' },
  { id: 'aus', label: 'Australian', note: '19, 22, 26' },
];
export const BOULDER_SYSTEMS: { id: BoulderSystem; label: string; note: string }[] = [
  { id: 'v', label: 'V-scale', note: 'V3, V5, V8' },
  { id: 'font', label: 'Font', note: '6A, 6C+, 7B' },
];

/** Same order and length as ROUTE_GRADES. */
const ROUTE_LABELS: Record<RouteSystem, string[]> = {
  yds: ROUTE_GRADES,
  french: ['4b', '4c', '5a', '5b', '5c', '6a', '6a+', '6b', '6b+', '6c', '6c+', '6c+', '7a', '7a+', '7b', '7b+', '7c', '7c+', '8a', '8a+', '8b', '8b+', '8c', '8c+', '9a', '≥9a+'],
  uiaa: ['IV+', 'V', 'V+', 'VI-', 'VI', 'VI+', 'VII-', 'VII', 'VII+', 'VII+/VIII-', 'VIII-', 'VIII-', 'VIII', 'VIII/VIII+', 'VIII+', 'IX-', 'IX', 'IX/IX+', 'IX+', 'X-', 'X', 'X+', 'XI-', 'XI', 'XI+', '≥XII-'],
  scand: ['4', '4+', '5-', '5', '5+', '6-', '6-/6', '6', '6+', '7-', '7', '7', '7+', '7+/8-', '8-', '8', '8/8+', '8+', '9-', '9-/9', '9', '9/9+', '9+', '>9+', '>9+', '>9+'],
  aus: ['13', '14', '15', '16', '17', '19', '19/20', '20', '21', '21/22', '22', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '≥36'],
};
const FONT_LABELS = ['4', '5', '5+', '6A', '6B', '6C', '7A', '7A+', '7B', '7C', '7C+', '8A', '≥8A+'];
/** Font splits some V grades in two. The upper half sits just above its V grade: 6A+ is index 3.4, which still rounds to V3. */
const FONT_HALVES: Record<string, number> = { '6A+': 3.4, '6B+': 4.4, '6C+': 5.4, '7B+': 8.4 };
const FONT_POINTS: { idx: number; label: string }[] = [
  ...FONT_LABELS.map((label, idx) => ({ idx, label })),
  ...Object.entries(FONT_HALVES).map(([label, idx]) => ({ idx, label })),
].sort((a, b) => a.idx - b.idx);

let routeSystem: RouteSystem = 'yds';
let boulderSystem: BoulderSystem = 'v';
/** Called by the store before every render, so labels follow the setting everywhere. */
export function setGradeSystems(route?: RouteSystem, boulder?: BoulderSystem) {
  routeSystem = route && ROUTE_LABELS[route] ? route : 'yds';
  boulderSystem = boulder === 'font' ? 'font' : 'v';
}
export const systemName = (t: ClimbType) => (t === 'boulder' ? BOULDER_SYSTEMS.find((s) => s.id === boulderSystem)! : ROUTE_SYSTEMS.find((s) => s.id === routeSystem)!).label;
export const isYds = () => routeSystem === 'yds';

/** Index on the standard scale of a stored grade ("V5", "5.11a", or a Font half like "6A+"); null for gym grades. */
export function gradeIndex(t: ClimbType, grade: string): number | null {
  const i = gradesFor(t).indexOf(grade);
  if (i >= 0) return i;
  return t === 'boulder' ? FONT_HALVES[grade] ?? null : null;
}

const clampIdx = (t: ClimbType, idx: number) => Math.max(0, Math.min(gradesFor(t).length - 1, idx));

/** The V or YDS label, whatever the climber's setting: for anything stored or sent (Crew posts, the watch). */
export function gradeLabelStd(t: ClimbType, idx: number | null | undefined): string {
  if (idx == null || Number.isNaN(idx)) return '—';
  return gradesFor(t)[clampIdx(t, Math.round(idx))];
}

/** Label at an index in a given system (for reading imported grades). */
export function gradeLabelIn(s: RouteSystem | BoulderSystem, idx: number): string {
  if (s === 'v') return BOULDER_GRADES[idx];
  return s === 'font' ? FONT_LABELS[idx] : ROUTE_LABELS[s][idx];
}

/** Grade at an index, in the climber's system. */
export function gradeLabel(t: ClimbType, idx: number | null | undefined): string {
  if (idx == null || Number.isNaN(idx)) return '—';
  if (t === 'route') return ROUTE_LABELS[routeSystem][clampIdx(t, Math.round(idx))];
  if (boulderSystem === 'v') return gradeLabelStd(t, idx);
  const v = clampIdx(t, idx);
  return FONT_POINTS.reduce((best, x) => (Math.abs(x.idx - v) < Math.abs(best.idx - v) ? x : best)).label;
}

/** A stored grade in the climber's system; custom gym grades stay as typed. */
export function showGrade(t: ClimbType, grade: string): string {
  const i = gradeIndex(t, grade);
  return i == null ? grade : gradeLabel(t, i);
}

/** A stored grade as its V or YDS label (a Font half becomes its V grade). */
export function stdGrade(t: ClimbType, grade: string): string {
  const i = gradeIndex(t, grade);
  return i == null ? grade : gradeLabelStd(t, i);
}

/** What the grade pickers offer: one button per label in the climber's system, with the value to store. */
export function gradeOptions(t: ClimbType): { value: string; label: string }[] {
  if (t === 'boulder' && boulderSystem === 'font') {
    return FONT_POINTS.map((x) => ({ value: Number.isInteger(x.idx) ? BOULDER_GRADES[x.idx] : x.label, label: x.label }));
  }
  const out: { value: string; label: string }[] = [];
  gradesFor(t).forEach((value, i) => {
    const label = gradeLabel(t, i);
    if (!out.some((o) => o.label === label)) out.push({ value, label });
  });
  return out;
}

/** Average grade label: V3.6 for boulders, ≈5.10c for routes; the nearest grade in other systems. */
export function gradeAvgLabel(t: ClimbType, v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return '—';
  return t === 'boulder' && boulderSystem === 'v' ? 'V' + v.toFixed(1) : '≈' + gradeLabel(t, v);
}

export interface OutcomeDef {
  id: Outcome;
  label: string;
  desc: string;
}

export const OUTCOMES: Record<ClimbType, OutcomeDef[]> = {
  route: [
    { id: 'onsight', label: 'On-sight', desc: 'First try, no beta' },
    { id: 'flash', label: 'Flash', desc: 'First try, with beta' },
    { id: 'redpoint', label: 'Redpoint', desc: 'Sent after attempts' },
    { id: 'project', label: 'Project', desc: 'Not sent yet' },
    { id: 'repeat', label: 'Repeat', desc: 'Climbed it before' },
  ],
  boulder: [
    { id: 'flash', label: 'Flash', desc: 'First try' },
    { id: 'sent', label: 'Sent', desc: 'After attempts' },
    { id: 'project', label: 'Project', desc: 'Not sent yet' },
    { id: 'repeat', label: 'Repeat', desc: 'Sent before' },
  ],
};

export function outcomeLabel(o: Outcome): string {
  const all = [...OUTCOMES.route, ...OUTCOMES.boulder];
  return all.find((d) => d.id === o)?.label ?? o;
}

/** Any completed climb, repeats included. */
export const isSend = (o: Outcome) => o !== 'project';
/** A first-time send (repeats excluded). Rates and attempts-per-send use these. */
export const isNewSend = (o: Outcome) => o !== 'project' && o !== 'repeat';
export const isFirstTry = (o: Outcome) => o === 'flash' || o === 'onsight';

/** Map an outcome across types when the climber switches Routes ↔ Bouldering. */
export function mapOutcome(o: Outcome, to: ClimbType): Outcome {
  const ids = OUTCOMES[to].map((d) => d.id);
  if (ids.includes(o)) return o;
  if (o === 'redpoint') return 'sent';
  if (o === 'sent') return 'redpoint';
  if (o === 'onsight') return 'flash';
  return ids[0];
}

export const HOLD_COLORS: { name: string; hex: string }[] = [
  { name: 'Yellow', hex: '#F5D90A' },
  { name: 'Green', hex: '#3DBE6B' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Purple', hex: '#9B6CFF' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Orange', hex: '#FF8A3D' },
  { name: 'Pink', hex: '#F472B6' },
  { name: 'White', hex: '#F2F1EC' },
  { name: 'Black', hex: '#2A2B2E' },
  { name: 'Teal', hex: '#14B8A6' },
];
export const colorHex = (name?: string) => HOLD_COLORS.find((c) => c.name === name)?.hex ?? '#6B6E75';

export const ANGLES = ['slab', 'vertical', 'overhang', 'roof'] as const;
export const ANGLE_LABEL: Record<string, string> = { slab: 'Slab', vertical: 'Vertical', overhang: 'Overhang', roof: 'Roof' };
export const BOULDER_STYLES = ['Technical', 'Powerful', 'Dynamic', 'Slab', 'Compression', 'Coordination'];
export const ROUTE_HOLDS = ['Crimps', 'Slopers', 'Jugs', 'Pinches', 'Pockets', 'Endurance'];
