import type { AppData, ID } from '../types';
import { pyramid, sessionInfo, sessionRecords } from '../lib/stats';
import { gradeLabelStd, isSend, stdGrade } from '../lib/grades';
import type { PostData } from './types';

// Crew settings and bookkeeping kept on this device, in their own key (never inside the climbing log).
const KEY = 'dynomark.crew';

export type PostMode = 'ask' | 'auto' | 'never';
/** Who sees this climber close by, over Bluetooth. Off until chosen. */
export type NearbyMode = 'off' | 'crew' | 'all';
export type ShareField = 'gym' | 'duration' | 'grades' | 'attempts' | 'projects' | 'records';
export const SHARE_FIELDS: { id: ShareField; label: string; note: string }[] = [
  { id: 'gym', label: 'Gym', note: 'Where the session was' },
  { id: 'duration', label: 'Session duration', note: 'How long you climbed' },
  { id: 'grades', label: 'Grades', note: 'Top grade and grade pyramid' },
  { id: 'attempts', label: 'Attempts and flashes', note: 'Tries and first-try sends' },
  { id: 'projects', label: 'Project sends', note: 'When you send one of your projects' },
  { id: 'records', label: 'Records and firsts', note: 'New personal records from the session' },
];

export interface CrewLocal {
  postMode: PostMode;
  share: Record<ShareField, boolean>;
  /** Local session id → post id, so a session is never posted twice and can be deleted from Crew. */
  posted: Record<ID, string>;
  /** Sessions the climber chose not to post (so "ask" doesn't ask again). */
  skipped: ID[];
  /** Friends whose posts are hidden from this feed (they stay friends). */
  muted: string[];
  /** Suggested people the climber dismissed. */
  dismissed: string[];
  /** Friends whose project sends should be highlighted. */
  watch: string[];
  nearby: NearbyMode;
  onboarded: boolean;
}

const DEFAULTS: CrewLocal = {
  postMode: 'ask',
  share: { gym: true, duration: true, grades: true, attempts: true, projects: true, records: true },
  posted: {},
  skipped: [],
  muted: [],
  dismissed: [],
  watch: [],
  nearby: 'off',
  onboarded: false,
};

export function loadLocal(): CrewLocal {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, share: { ...DEFAULTS.share } };
    const v = JSON.parse(raw) as Partial<CrewLocal>;
    const share = { ...DEFAULTS.share, ...(v.share ?? {}) };
    // Set up before records existed and posting automatically: don't start sharing something new without asking.
    if (v.share && v.share.records === undefined && v.postMode === 'auto') share.records = false;
    return { ...DEFAULTS, ...v, share };
  } catch {
    return { ...DEFAULTS, share: { ...DEFAULTS.share } };
  }
}

export function saveLocal(v: CrewLocal) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage full or blocked */ }
}

export function clearLocal() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Usernames: 3–20 lower-case letters, numbers or underscores. The server enforces the same pattern and a
// reserved list; this filter also stops the most obvious insults before they're sent.
// ---------------------------------------------------------------------------
const BAD = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'retard', 'whore', 'slut', 'nazi', 'hitler', 'rape', 'porn', 'dick', 'pussy', 'bitch', 'kkk'];
const RESERVED = ['admin', 'administrator', 'dynomark', 'dynomark_app', 'support', 'help', 'staff', 'moderator', 'official', 'studiovektor', 'studio_vektor', 'apple', 'root', 'system', 'null', 'undefined'];

export const normalizeUsername = (u: string) => u.trim().replace(/^@/, '').toLowerCase();

export function usernameProblem(u: string): string | null {
  const n = normalizeUsername(u);
  if (!n) return 'Choose a username';
  if (!/^[a-z0-9_]{3,20}$/.test(n)) return 'Use 3–20 letters, numbers or underscores';
  if (RESERVED.includes(n)) return '@' + n + ' is reserved';
  const flat = n.replace(/[_0-9]/g, '');
  if (BAD.some((b) => flat.includes(b))) return 'Pick a different username';
  return null;
}

// ---------------------------------------------------------------------------
// Building a post from a local session, with only the fields the climber switched on.
// ---------------------------------------------------------------------------
export function buildPost(d: AppData, sessionId: ID, share: Record<ShareField, boolean>, gymName: (id: ID) => string): PostData | null {
  const s = d.sessions.find((x) => x.id === sessionId);
  if (!s) return null;
  const info = sessionInfo(s, d.climbs);
  if (!info.climbs.length) return null;
  const types = new Set(info.climbs.map((c) => c.type));
  const style: PostData['style'] = types.size > 1 ? 'mixed' : types.has('route') ? 'route' : 'boulder';
  const out: PostData = { at: s.startedAt, style, climbs: info.climbs.length, sends: info.sends };
  if (share.gym) out.gym = gymName(s.gymId);
  if (share.duration && s.endedAt) out.durationMin = Math.max(1, Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000));
  if (share.grades) {
    if (info.topB != null) out.topBoulder = gradeLabelStd('boulder', info.topB);
    if (info.topR != null) out.topRoute = gradeLabelStd('route', info.topR);
    const main = style === 'route' ? 'route' : 'boulder';
    out.pyramid = pyramid(info.climbs.filter((c) => !c.warmup), main).slice(0, 5).reverse().map((p) => ({ g: gradeLabelStd(main, p.idx), sent: p.sent, tried: p.tried }));
  }
  if (share.attempts) { out.flashes = info.flashes; out.attempts = info.attempts; }
  if (share.projects) {
    const sentHere = d.projects.find((p) => p.status === 'sent' && p.sentAt && info.climbs.some((c) => c.projectId === p.id && isSend(c.outcome)));
    if (sentHere) out.project = { name: sentHere.name, grade: stdGrade(sentHere.type, sentHere.grade), tries: sentHere.attempts.reduce((n, a) => n + a.tries, 0), sessions: sentHere.attempts.length };
  }
  if (share.records) {
    // Grades and tries stay out if the climber switched those off.
    const rec = sessionRecords(sessionId, d.climbs, d.sessions)
      .filter((x) => (x.k === 'boulder' || x.k === 'route' || x.k === 'lead' ? share.grades : x.k === 'flashes' ? share.attempts : true))
      .map(({ k, idx, n }) => ({ k, ...(idx != null ? { g: gradeLabelStd(k === 'boulder' ? 'boulder' : 'route', idx) } : {}), ...(n != null ? { n } : {}) }));
    if (rec.length) out.records = rec.slice(0, 5);
  }
  return out;
}

/** "1h 52m" */
export const fmtMinutes = (m: number) => (m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + ' min');
