// Bring climbs in from a spreadsheet or another app's CSV export. Columns are recognised by their names and can be changed
// before anything is saved. Runs on this device only.
import type { AppData, Climb, ClimbType, Gym, Outcome, Session } from '../types';
import { BOULDER_GRADES, ROUTE_GRADES, gradeIndex, gradeLabelStd, gradeLabelIn, type BoulderSystem, type RouteSystem } from './grades';
import { dayKey } from './dates';
import { normText } from './gymdir';
import { uid } from '../store/actions';

export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, '');
  const first = s.slice(0, s.search(/[\r\n]|$/));
  const sep = ([',', ';', '\t'] as const).map((c) => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

export type Field = 'date' | 'time' | 'grade' | 'type' | 'lead' | 'outcome' | 'attempts' | 'gym' | 'name' | 'notes' | 'color' | 'rope';
export const FIELDS: { id: Field; label: string; need?: boolean; alias: string[] }[] = [
  { id: 'date', label: 'Date', need: true, alias: ['date', 'day', 'climbed at', 'climb date', 'ascent date', 'logged at', 'created at', 'timestamp', 'datum', 'fecha'] },
  { id: 'grade', label: 'Grade', need: true, alias: ['grade', 'difficulty', 'rating', 'route grade', 'problem grade', 'my grade', 'grado', 'cotation', 'ascent grade'] },
  { id: 'type', label: 'Boulder or route', alias: ['type', 'climb type', 'discipline', 'route type', 'category', 'climbing type'] },
  // Listed before Result, so a "Lead Style" column is never taken for it.
  { id: 'lead', label: 'Lead result (if separate)', alias: ['lead style'] },
  { id: 'outcome', label: 'Result', alias: ['outcome', 'result', 'style', 'ascent type', 'send type', 'tick type', 'status', 'sent'] },
  { id: 'attempts', label: 'Attempts', alias: ['attempts', 'tries', 'attempt count', 'number of attempts', 'number of tries'] },
  { id: 'gym', label: 'Gym', alias: ['gym', 'location', 'gym name', 'crag', 'venue', 'place', 'area', 'wall location'] },
  { id: 'name', label: 'Climb name', alias: ['name', 'route', 'climb', 'problem', 'route name', 'climb name', 'title'] },
  { id: 'notes', label: 'Notes', alias: ['notes', 'comment', 'comments', 'note', 'description', 'your notes'] },
  { id: 'color', label: 'Hold color', alias: ['color', 'colour', 'hold color', 'holds'] },
  { id: 'rope', label: 'Lead or top rope', alias: ['rope style', 'rope', 'belay'] },
  { id: 'time', label: 'Time', alias: ['time', 'start time'] },
];
export type Mapping = Partial<Record<Field, number>>;

const plain = (s: string) => normText(s.replace(/_/g, ' '));
export function guessMapping(head: string[]): Mapping {
  const h = head.map(plain), m: Mapping = {}, used = new Set<number>();
  for (const pass of [0, 1]) for (const f of FIELDS) {
    if (m[f.id] != null) continue;
    for (const a of f.alias) {
      const i = h.findIndex((x, k) => !used.has(k) && (pass === 0 ? x === a : a.length > 3 && x.includes(a)));
      if (i >= 0) { m[f.id] = i; used.add(i); break; }
    }
  }
  return m;
}

export type DateOrder = 'mdy' | 'dmy';
/** dd/mm or mm/dd can't be told apart from one date; a whole column usually can. */
export function guessDateOrder(values: string[]): DateOrder | null {
  for (const v of values) {
    const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(v);
    if (!m) continue;
    if (Number(m[1]) > 12) return 'dmy';
    if (Number(m[2]) > 12) return 'mdy';
    if (v.includes('.')) return 'dmy';
  }
  return null;
}
export function parseDate(v: string, order: DateOrder, time = ''): Date | null {
  let y = 0, mo = 0, d = 0, hh = 12, mm = 0;
  const iso = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?/.exec(v);
  const num = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:,?\s+(\d{1,2}):(\d{2}))?/.exec(v);
  if (iso) {
    if (iso[6]) { const t = new Date(v.trim().replace(' ', 'T')); if (!Number.isNaN(t.getTime())) return t; }
    [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (iso[4]) [hh, mm] = [Number(iso[4]), Number(iso[5])];
  } else if (num) {
    y = Number(num[3]); if (y < 100) y += 2000;
    [mo, d] = order === 'mdy' ? [Number(num[1]), Number(num[2])] : [Number(num[2]), Number(num[1])];
    if (num[4]) [hh, mm] = [Number(num[4]), Number(num[5])];
  } else {
    if (!/[a-z]{3}/i.test(v)) return null;
    const t = new Date(v);
    if (Number.isNaN(t.getTime())) return null;
    [y, mo, d, hh, mm] = [t.getFullYear(), t.getMonth() + 1, t.getDate(), t.getHours() || 12, t.getMinutes()];
  }
  const tm = /^\s*(\d{1,2}):(\d{2})/.exec(time);
  if (tm) [hh, mm] = [Number(tm[1]), Number(tm[2])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mm > 59 || y < 1980) return null;
  const t = new Date(y, mo - 1, d, hh, mm);
  return t.getDate() === d ? t : null;
}

const FR = /^([3-9])([abc])?(\+)?$/i;
/** The stored grade for a label in some system; null when it can't be placed (it is then kept as typed). */
export function readGrade(raw: string, hint: ClimbType | null, route: RouteSystem, boulder: BoulderSystem): { type: ClimbType; grade: string; idx: number | null } {
  // "5.11a/b", "V4-5", "6b+ / 6c": the first one.
  // "5.10c PG13", "5.9 R", "V4 X": the safety rating isn't part of the grade.
  const g = raw.trim().replace(/\s+(PG-?13|R|X)$/i, '').replace(/^V-?easy$/i, 'VB').replace(/^(font|fb|f)\s+/i, '').split(/\s*(?:\/|–|\bto\b)\s*/)[0].trim().replace(/\s+/g, '');
  const at = (type: ClimbType, idx: number) => ({ type, grade: gradeLabelStd(type, idx), idx });
  const v = /^V(\d{1,2}|B)(?:[-+]|\+?-\d+)?$/i.exec(g);
  if (v) return at('boulder', v[1].toUpperCase() === 'B' ? 0 : Math.min(Number(v[1]), BOULDER_GRADES.length - 1));
  const y = /^5\.(\d{1,2})([abcd])?([+-])?$/i.exec(g);
  if (y) {
    const n = Number(y[1]);
    if (n <= 9) return at('route', Math.max(0, n - 5));
    const letter = y[2]?.toLowerCase() ?? (y[3] === '-' ? 'a' : y[3] === '+' ? 'd' : 'b');
    if (n >= 15) return at('route', ROUTE_GRADES.length - 1);
    return at('route', ROUTE_GRADES.indexOf(`5.${n}${letter}`));
  }
  const type = hint ?? (FR.test(g) ? (/[ABC]/.test(g) ? 'boulder' : 'route') : /^[IVX]+[+-]?$/.test(g) ? 'route' : 'boulder');
  if (type === 'boulder') {
    if (boulder === 'font' || FR.test(g)) {
      const label = g.toUpperCase();
      for (let i = 0; i < BOULDER_GRADES.length; i++) if (gradeLabelIn('font', i) === label) return at('boulder', i);
      const half = gradeIndex('boulder', label);
      if (half != null) return { type, grade: label, idx: half };
      if (/^8[ABC]\+?$/.test(label)) return at('boulder', BOULDER_GRADES.length - 1);
    }
    return { type, grade: raw.trim(), idx: null };
  }
  const sys: RouteSystem[] = [route, FR.test(g) ? 'french' : /^[IVX]+[+-]?$/i.test(g) ? 'uiaa' : /^\d{2}$/.test(g) ? 'aus' : route];
  for (const s of sys) {
    if (s === 'yds') continue;
    for (let i = 0; i < ROUTE_GRADES.length; i++) if (gradeLabelIn(s, i).toLowerCase() === g.toLowerCase()) return at('route', i);
    if (s === 'french') {
      // Without a letter ("6", "7+") or between listed steps: the nearest listed grade below.
      const m = FR.exec(g);
      if (m) { const base = m[1] + (m[2]?.toLowerCase() ?? (m[3] ? 'c' : 'a')); for (let i = 0; i < ROUTE_GRADES.length; i++) if (gradeLabelIn('french', i) === base) return at('route', i); if (m[1] === '9') return at('route', ROUTE_GRADES.length - 1); }
    }
  }
  return { type, grade: raw.trim(), idx: null };
}

function readType(v: string): ClimbType | null {
  const t = plain(v);
  if (/\bboulder|\bproblem|\bbloc\b/.test(t)) return 'boulder';
  if (/\broute|\brope|\blead|\btop|\bsport|\bauto|\btr\b|\btrad/.test(t)) return 'route';
  return null;
}
function readOutcome(v: string, type: ClimbType, attempts: number): Outcome {
  const t = plain(v);
  const sent: Outcome = type === 'boulder' ? 'sent' : 'redpoint';
  if (/on ?sight|\bos\b/.test(t)) return type === 'route' ? 'onsight' : 'flash';
  if (/flash|\bfl\b/.test(t)) return 'flash';
  if (/repeat|again|lap/.test(t)) return 'repeat';
  if (/project|attempt|fell|hung|not sent|unsent|no send|working|\bfail|^false$|^no$|^0$|incomplete/.test(t)) return 'project';
  if (/red ?point|pink ?point|send|sent|top|tick|done|complete|^true$|^yes$|^1$|\brp\b|fell hung/.test(t)) return attempts === 1 && !t.includes('red') ? 'flash' : sent;
  return attempts === 1 ? 'flash' : sent;
}

export interface ImportRow { line: number; at: Date; type: ClimbType; grade: string; gradeIdx: number | null; outcome: Outcome; attempts: number; gym: string; name?: string; notes?: string; color?: string; rope?: 'lead' | 'top-rope' }
export interface ImportOptions { map: Mapping; order: DateOrder; route: RouteSystem; boulder: BoulderSystem; defaultType: ClimbType | 'auto'; fallbackGym: string }

export function readRows(rows: string[][], o: ImportOptions): { ok: ImportRow[]; skipped: { line: number; why: string }[] } {
  const ok: ImportRow[] = [], skipped: { line: number; why: string }[] = [];
  const cell = (r: string[], f: Field) => (o.map[f] == null ? '' : (r[o.map[f]!] ?? '').trim());
  rows.forEach((r, i) => {
    const line = i + 2;
    const at = parseDate(cell(r, 'date'), o.order, cell(r, 'time'));
    if (!at) { skipped.push({ line, why: 'no date' }); return; }
    if (at.getTime() > Date.now() + 86400000) { skipped.push({ line, why: 'date in the future' }); return; }
    const raw = cell(r, 'grade');
    if (!raw) { skipped.push({ line, why: 'no grade' }); return; }
    const hint = readType(cell(r, 'type')) ?? (o.defaultType === 'auto' ? null : o.defaultType);
    const g = readGrade(raw, hint, o.route, o.boulder);
    const n = parseInt(cell(r, 'attempts'), 10);
    const outcome = readOutcome(cell(r, 'lead') || cell(r, 'outcome'), g.type, Number.isFinite(n) ? n : 0);
    const first = outcome === 'flash' || outcome === 'onsight';
    const attempts = first ? 1 : Math.max(outcome === 'project' || outcome === 'repeat' ? 1 : 2, Math.min(200, Number.isFinite(n) && n > 0 ? n : 1));
    const color = cell(r, 'color');
    const rope = cell(r, 'rope') || cell(r, 'type') + ' ' + cell(r, 'outcome');
    // A crag path ("State > Area > Crag"): the crag is the place.
    const place = cell(r, 'gym').split('>').map((x) => x.trim()).filter(Boolean).pop() ?? '';
    ok.push({ line, at, type: g.type, grade: g.grade, gradeIdx: g.idx, outcome, attempts, gym: place || o.fallbackGym, name: cell(r, 'name').slice(0, 80) || undefined, notes: cell(r, 'notes').slice(0, 500) || undefined, color: color ? color[0].toUpperCase() + color.slice(1).toLowerCase() : undefined, rope: g.type === 'route' ? (/\blead\b/i.test(rope) ? 'lead' : /top.?rope|\btr\b|auto/i.test(rope) ? 'top-rope' : undefined) : undefined });
  });
  return { ok, skipped };
}

/** Two rows are the same climb when day, gym, grade, result, name and attempts all match. */
const sig = (day: string, gymId: string, c: { type: string; grade: string; outcome: string; name?: string; attempts: number }) => [day, gymId, c.type, c.grade, c.outcome, c.name ?? '', c.attempts].join('|');

export interface ImportPlan { data: AppData; added: number; duplicates: number; sessions: number; newGyms: string[]; gymOf: Map<string, string> }

/** Works out the log after importing, without saving it. `known` = gyms the app already knows, plus any the climber matched by hand. */
export function planImport(d: AppData, rows: ImportRow[], known: Gym[]): ImportPlan {
  const byName = new Map<string, Gym>();
  known.forEach((g) => { const k = normText(g.name); if (!byName.has(k)) byName.set(k, g); });
  const customGyms = d.customGyms.slice(), newGyms: string[] = [], gymOf = new Map<string, string>(), usedSaved: Gym[] = [];
  const gymId = (name: string) => {
    const k = normText(name) || 'imported climbs';
    const have = gymOf.get(k);
    if (have) return have;
    let g = byName.get(k);
    if (!g) {
      g = { id: uid('g'), name: name.trim().slice(0, 80) || 'Imported climbs', brand: 'Custom', city: '', state: '', website: '', disciplines: null, disciplinesSource: null, amenities: [], custom: true };
      customGyms.push(g); newGyms.push(g.name);
    } else if (!g.custom) usedSaved.push(g);
    gymOf.set(k, g.id);
    return g.id;
  };
  // How many of each climb the log already has, so importing the same file twice adds nothing.
  const left = new Map<string, number>();
  const sessions = d.sessions.slice(), climbs = d.climbs.slice();
  d.climbs.forEach((c) => { const k = sig(dayKey(c.at), c.gymId, c); left.set(k, (left.get(k) ?? 0) + 1); });
  let added = 0, duplicates = 0, newSessions = 0;
  for (const r of rows.slice().sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const g = gymId(r.gym), day = dayKey(r.at), k = sig(day, g, r);
    const n = left.get(k) ?? 0;
    if (n > 0) { left.set(k, n - 1); duplicates++; continue; }
    let s = sessions.find((x) => x.gymId === g && dayKey(x.startedAt) === day);
    if (!s) { s = { id: uid('s'), gymId: g, startedAt: r.at.toISOString(), endedAt: new Date(r.at.getTime() + 90 * 60000).toISOString() } as Session; sessions.push(s); newSessions++; }
    const t = r.at.toISOString();
    if (s.endedAt && (t > s.endedAt || t < s.startedAt)) {
      const i = sessions.indexOf(s);
      s = { ...s, startedAt: t < s.startedAt ? t : s.startedAt, endedAt: t > s.endedAt ? t : s.endedAt };
      sessions[i] = s;
    }
    const c: Climb = { id: uid('c'), sessionId: s.id, gymId: g, type: r.type, grade: r.grade, gradeIdx: r.gradeIdx, outcome: r.outcome, attempts: r.attempts, ropeStyle: r.rope, color: r.color, styles: [], name: r.name, notes: r.notes, at: t };
    climbs.push(c); added++;
  }
  sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  climbs.sort((a, b) => a.at.localeCompare(b.at));
  const saved = d.savedGyms ?? [], ids = new Set(saved.map((x) => x.id));
  return { data: { ...d, customGyms, savedGyms: [...usedSaved.filter((x) => !ids.has(x.id) && x.listed), ...saved], sessions, climbs }, added, duplicates, sessions: newSessions, newGyms, gymOf };
}
