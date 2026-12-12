// Crew → Find partners: the climber profile other climbers can find (opt-in, 18+ only).
// No free text between climbers: requests use a fixed intro line, invites use fixed replies.
// Grades are stored as indexes into BOULDER_GRADES / ROUTE_GRADES; every reader sees them in their own grade system.

/** What a climber does at a gym. Used for invites to climb; a profile no longer lists disciplines. */
export type Discipline =
  | 'in-boulder' | 'in-sport' | 'in-toprope' | 'in-lead' | 'out-boulder' | 'out-sport' | 'trad' | 'multipitch'
  | 'speed' | 'comp' | 'crack' | 'alpine' | 'ice';
export const DISCIPLINES: { id: Discipline; label: string; short: string; kind: 'boulder' | 'route' | 'other'; outdoor: boolean }[] = [
  { id: 'in-boulder', label: 'Indoor bouldering', short: 'Bouldering', kind: 'boulder', outdoor: false },
  { id: 'in-sport', label: 'Indoor sport', short: 'Sport', kind: 'route', outdoor: false },
  { id: 'in-toprope', label: 'Indoor top rope', short: 'Top rope', kind: 'route', outdoor: false },
  { id: 'in-lead', label: 'Indoor lead', short: 'Lead', kind: 'route', outdoor: false },
  { id: 'out-boulder', label: 'Outdoor bouldering', short: 'Outdoor bouldering', kind: 'boulder', outdoor: true },
  { id: 'out-sport', label: 'Outdoor sport', short: 'Outdoor sport', kind: 'route', outdoor: true },
  { id: 'trad', label: 'Trad', short: 'Trad', kind: 'route', outdoor: true },
  { id: 'multipitch', label: 'Multi-pitch', short: 'Multi-pitch', kind: 'route', outdoor: true },
  { id: 'speed', label: 'Speed', short: 'Speed', kind: 'other', outdoor: false },
  { id: 'comp', label: 'Competition', short: 'Comps', kind: 'other', outdoor: false },
  { id: 'crack', label: 'Crack', short: 'Crack', kind: 'route', outdoor: true },
  { id: 'alpine', label: 'Alpine', short: 'Alpine', kind: 'route', outdoor: true },
  { id: 'ice', label: 'Ice', short: 'Ice', kind: 'other', outdoor: true },
];
/** The choices when inviting someone to climb at a gym. */
export const INVITE_DISCIPLINES: Discipline[] = ['in-boulder', 'in-toprope', 'in-lead', 'in-sport'];

export type Qual = 'tr-belay' | 'lead-belay' | 'lead-climb';
export const QUALS: { id: Qual; label: string; gymCanVerify: boolean }[] = [
  { id: 'tr-belay', label: 'Top-rope belay', gymCanVerify: true },
  { id: 'lead-belay', label: 'Lead belay', gymCanVerify: true },
  { id: 'lead-climb', label: 'Lead climbing', gymCanVerify: true },
];
/** 'self' = the climber says so. 'gym' = the climber says a gym checked them (a belay card or test). Never inferred. */
export type QualSource = 'self' | 'gym';

export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS: { id: Day; label: string; short: string }[] = [
  { id: 'mon', label: 'Monday', short: 'Mon' }, { id: 'tue', label: 'Tuesday', short: 'Tue' }, { id: 'wed', label: 'Wednesday', short: 'Wed' },
  { id: 'thu', label: 'Thursday', short: 'Thu' }, { id: 'fri', label: 'Friday', short: 'Fri' }, { id: 'sat', label: 'Saturday', short: 'Sat' }, { id: 'sun', label: 'Sunday', short: 'Sun' },
];
export type TimeOfDay = 'early' | 'morning' | 'afternoon' | 'evening' | 'flexible';
export const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'early', label: 'Early morning' }, { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' }, { id: 'evening', label: 'Evening' }, { id: 'flexible', label: 'Flexible' },
];

export type Approach = 'social' | 'performance' | 'training' | 'project' | 'adventure';
export const APPROACHES: { id: Approach; label: string }[] = [
  { id: 'social', label: 'Casual and social' }, { id: 'performance', label: 'Focused on performance' }, { id: 'training', label: 'Training' }, { id: 'project', label: 'Projecting' },
  { id: 'adventure', label: 'Adventure' },
];

/** Optional, never shown to anyone: only used to match both ways. */
export type Gender = 'female' | 'male';
export const GENDERS: { id: Gender; label: string }[] = [{ id: 'female', label: 'Female' }, { id: 'male', label: 'Male' }];
export type AgeBand = '18-25' | '26-35' | '36-45' | '46-55' | '56+';
export const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: '18-25', label: '18–25' }, { id: '26-35', label: '26–35' }, { id: '36-45', label: '36–45' }, { id: '46-55', label: '46–55' }, { id: '56+', label: '56+' },
];
export interface Me { gender?: Gender; age?: AgeBand }
/** Who the climber wants to be matched with. Empty = anyone. */
export interface Want { genders: Gender[]; ages: AgeBand[] }

/** Does each side fit what the other asked for? Same rule as partner_fits() on the server. */
export function fits(a: { me?: Me; want?: Want }, b: { me?: Me; want?: Want }) {
  const wants = (s: { want?: Want }, o: { me?: Me }) => (!s.want?.genders.length || (!!o.me?.gender && s.want.genders.includes(o.me.gender)))
    && (!s.want?.ages.length || (!!o.me?.age && s.want.ages.includes(o.me.age)));
  return wants(a, b) && wants(b, a);
}

/**
 * Typical gym grades: a range instead of a single grade. `lo`–`hi` are indexes into ROUTE_GRADES / BOULDER_GRADES;
 * `at` is the index stored for a climber who picks the range.
 */
export interface Band { lo: number; hi: number; at: number; name: string }
export const BANDS: Record<'route' | 'boulder', Band[]> = {
  route: [{ lo: 0, hi: 4, at: 2, name: 'Beginner' }, { lo: 5, hi: 8, at: 7, name: 'Intermediate' }, { lo: 9, hi: 12, at: 11, name: 'Advanced' }, { lo: 13, hi: 25, at: 15, name: 'Very advanced' }],
  boulder: [{ lo: 0, hi: 2, at: 1, name: 'Beginner' }, { lo: 3, hi: 4, at: 3, name: 'Intermediate' }, { lo: 5, hi: 6, at: 5, name: 'Advanced' }, { lo: 7, hi: 12, at: 8, name: 'Very advanced' }],
};
export const bandOf = (t: 'route' | 'boulder', idx: number | undefined) => (idx == null ? undefined : BANDS[t].find((b) => idx >= b.lo && idx <= b.hi));

/** Distance choices in Find (km). */
export const RADII = [5, 10, 25, 50, 100] as const;
/** How far Find looks until the climber picks another distance. */
export const DEFAULT_RADIUS_KM = 25;

/** A gym from the DYNOMARK directory. Gyms and crags the climber added themselves are never sent (they stay private). */
export interface GymRef { id: string; name: string; city: string; lat?: number; lng?: number }

/** Sections a climber can show to everyone listed, only to their crew, or to nobody. */
export type Section = 'photo' | 'about' | 'grades' | 'belay' | 'gyms' | 'availability' | 'style' | 'log';
export type Shown = 'everyone' | 'crew' | 'hidden';
export const SECTIONS: { id: Section; label: string }[] = [
  { id: 'photo', label: 'Photo' }, { id: 'about', label: 'About me' }, { id: 'grades', label: 'Grades' },
  { id: 'belay', label: 'Belay and safety' }, { id: 'gyms', label: 'Gyms' }, { id: 'availability', label: 'Availability' },
  { id: 'style', label: 'How I like to climb' }, { id: 'log', label: 'Stats from my DYNOMARK log' },
];

export type LogStat = 'topRoute' | 'topBoulder' | 'recentRoute' | 'recentBoulder' | 'sessions' | 'perWeek' | 'flashRate' | 'projects';
export const LOG_STATS: { id: LogStat; label: string }[] = [
  { id: 'topRoute', label: 'Hardest route sent' }, { id: 'topBoulder', label: 'Hardest boulder sent' },
  { id: 'recentRoute', label: 'Hardest route, last 60 days' }, { id: 'recentBoulder', label: 'Hardest boulder, last 60 days' },
  { id: 'sessions', label: 'Sessions logged' }, { id: 'perWeek', label: 'Sessions a week (last 8 weeks)' },
  { id: 'flashRate', label: 'Flash rate' }, { id: 'projects', label: 'Active projects' },
];
/** Values copied from the log at the moment the climber publishes. Grades are indexes. */
export type LogValues = Partial<Record<LogStat, number>>;

/** Grades are indexes into ROUTE_GRADES / BOULDER_GRADES. `comfy` is the grade they climb comfortably; `lo`–`hi` is the range they'd like a partner to climb at. */
export interface Grades { comfy?: number; lo?: number; hi?: number }

export interface PartnerProfile {
  v: 1;
  /** Shown in Find. Off by default; can be switched off any time (deactivate). */
  listed: boolean;
  /** The climber confirmed they are 18 or older. Never shown, only checked. */
  adult: boolean;
  /** Steps finished in the profile editor, so a half-done profile can be picked up later. */
  done: number[];
  about: { bio: string; city: string; area: string; languages: string[]; pronouns: string };
  route: Grades;
  boulder: Grades;
  belay: Partial<Record<Qual, QualSource>>;
  gyms: { primary?: GymRef; secondary: GymRef[] };
  /** Rounded to about 10 km. From the primary gym, or the climber's own position if they asked; never an address. */
  near?: { lat: number; lng: number };
  /** `times` are for weekdays, `weekend` for Saturday and Sunday (empty = same as weekdays). */
  availability: { days: Day[]; times: TimeOfDay[]; weekend?: TimeOfDay[] };
  me?: Me;
  want?: Want;
  style: { approach: Approach[] };
  show: Record<Section, Shown>;
  log: { share: Partial<Record<LogStat, boolean>>; values: LogValues; at?: string };
}

export type MatchPart = 'grades' | 'place' | 'availability' | 'style';

export const blankProfile = (): PartnerProfile => ({
  v: 1, listed: false, adult: false, done: [],
  about: { bio: '', city: '', area: '', languages: [], pronouns: '' },
  route: {}, boulder: {},
  belay: {},
  gyms: { secondary: [] },
  availability: { days: [], times: [], weekend: [] },
  me: {},
  want: { genders: [], ages: [] },
  style: { approach: [] },
  show: { photo: 'everyone', about: 'everyone', grades: 'everyone', belay: 'everyone', gyms: 'everyone', availability: 'everyone', style: 'everyone', log: 'crew' },
  log: { share: {}, values: {} },
});

/** A stored profile reduced to the fields the app still uses. Profiles saved by earlier test builds carry extra fields; they're dropped on the next save. */
export function sanitizeProfile(m: Partial<PartnerProfile> & Record<string, any>): PartnerProfile {
  const b = blankProfile();
  const grades = (g: Record<string, any> | undefined): Grades => ({ comfy: g?.comfy ?? undefined, lo: g?.lo ?? undefined, hi: g?.hi ?? undefined });
  const belay: Partial<Record<Qual, QualSource>> = {};
  QUALS.forEach((q) => { const v = m.belay?.[q.id]; if (v === 'self' || v === 'gym') belay[q.id] = v; });
  const days = DAYS.map((d) => d.id).filter((d) => m.availability?.days?.includes(d));
  const times = TIMES.map((t) => t.id).filter((t) => m.availability?.times?.includes(t));
  return {
    ...b, v: 1, listed: !!m.listed, adult: !!m.adult, done: Array.isArray(m.done) ? m.done.filter((i: number) => i >= 0 && i < STEPS.length) : [],
    about: { ...b.about, ...m.about }, route: grades(m.route), boulder: grades(m.boulder), belay,
    gyms: { primary: m.gyms?.primary, secondary: (m.gyms?.secondary ?? []).slice(0, 5) },
    near: m.near, availability: { days, times, weekend: TIMES.map((t) => t.id).filter((t) => m.availability?.weekend?.includes(t)) },
    me: { gender: GENDERS.find((g) => g.id === m.me?.gender)?.id, age: AGE_BANDS.find((a) => a.id === m.me?.age)?.id },
    want: { genders: GENDERS.map((g) => g.id).filter((g) => m.want?.genders?.includes(g)), ages: AGE_BANDS.map((a) => a.id).filter((a) => m.want?.ages?.includes(a)) },
    style: { approach: (m.style?.approach ?? []).filter((x: Approach) => APPROACHES.some((a) => a.id === x)) },
    show: { ...b.show, ...m.show }, log: { share: m.log?.share ?? {}, values: m.log?.values ?? {}, at: m.log?.at },
  };
}

/** Someone in Find or on a profile page. `p` holds only the sections they let this viewer see. */
export interface Climber {
  id: string;
  username: string;
  firstName?: string | null;
  p: Partial<PartnerProfile>;
  /** Kilometres between the two rounded positions, rounded again. Undefined when either hasn't shared one. */
  km?: number;
  relation: 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';
  /** Intro line they sent with a request to this viewer, if any. */
  intro?: number;
  /** Days since they last opened Find or changed their profile (rounded; never exact times). */
  activeDays?: number;
  /** Sample climber in the demo. Never in live data. */
  sample?: boolean;
}

/** The fixed intro lines a connection request can carry. Index stored on the server; no free text. */
export const INTROS = [
  'I climb at the same gym. Want to climb together sometime?',
  'Looking for a regular partner at a similar level.',
  'Need a belay partner for routes.',
  'Want to work projects together?',
  'Up for a bouldering session?',
  'Planning to climb outdoors soon. Interested?',
];

/** Fixed replies inside an invite (the only "messages"). */
export const REPLIES = ["I'm in", "Can't make it", 'Running late', 'Another day?', "I'm here", 'Thanks for the session!'];
export const INVITE_NOTES = ['Projecting', 'Easy session', 'Training', 'Need a belay partner', 'Bouldering', 'Lead laps'];

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
export interface Invite {
  id: string;
  from: { id: string; username: string; firstName?: string | null };
  to: { id: string; username: string; firstName?: string | null };
  gym: { id: string; name: string };
  at: string;
  durationMin: number;
  discipline: Discipline;
  note?: number;
  status: InviteStatus;
  replies: { by: string; code: number; at: string }[];
  createdAt: string;
}

/** Invite as the screens see it: completed once an accepted session's time has passed. */
export const inviteState = (i: Invite, now = Date.now()): InviteStatus | 'completed' =>
  i.status === 'accepted' && Date.parse(i.at) + i.durationMin * 6e4 < now ? 'completed' : i.status;

// ---------------------------------------------------------------------------
// Text the climber types: bio, city, area, pronouns. Strangers can read it, so no contact details, links or
// abuse (App Store guideline 1.2). The server checks the length again.
// ---------------------------------------------------------------------------
const CONTACT = [
  /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|app|me|co|ly|gg)\b/i,
  /[\w.+-]+@[\w-]+\.[\w.]+/,
  /(\+?\d[\s().-]?){7,}/,
  /\b(insta(gram)?|snap(chat)?|whats ?app|telegram|tiktok|onlyfans|venmo|cash ?app)\b/i,
];
const ABUSE = /\b(fuck|shit|cunt|bitch|whore|slut|nigg|fag|retard|rape|kill yourself|kys|nazi|porn|nudes?|sexy|hookup|hook up)\w*/i;

/** A problem with a text field, or null. */
export function textProblem(s: string, max: number): string | null {
  const t = s.trim();
  if (t.length > max) return 'Keep it under ' + max + ' characters.';
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(t)) return 'That has characters we can’t show.';
  if (CONTACT.some((r) => r.test(t))) return 'No links, handles, emails or phone numbers. Climbers contact each other in DYNOMARK.';
  if (ABUSE.test(t)) return 'Please keep it friendly and about climbing.';
  return null;
}
export const TEXT_MAX = { bio: 280, city: 40, area: 40, pronouns: 20 } as const;

export const PRONOUNS = ['she/her', 'he/him', 'they/them', 'she/they', 'he/they'];
export const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Mandarin', 'Cantonese', 'Japanese', 'Korean', 'Hindi', 'Vietnamese', 'Tagalog', 'Arabic', 'Russian', 'Dutch', 'Polish', 'Swedish', 'Hebrew', 'Turkish'];

/** Steps of the profile editor. */
export const STEPS = ['Basics', 'Grades', 'Belay and safety', 'Gyms', 'Availability', 'How you climb'] as const;

/** What a profile still needs before it can be listed. */
export function listProblems(p: PartnerProfile): string[] {
  const out: string[] = [];
  if (!p.adult) out.push('Confirm you’re 18 or older');
  if (!p.about.city.trim()) out.push('Add your city');
  if (p.route.comfy == null && p.boulder.comfy == null) out.push('Add your typical gym grade');
  if (!p.gyms.primary) out.push('Choose a main gym');
  const bad = [textProblem(p.about.bio, TEXT_MAX.bio), textProblem(p.about.city, TEXT_MAX.city), textProblem(p.about.area, TEXT_MAX.area), textProblem(p.about.pronouns, TEXT_MAX.pronouns)].find(Boolean);
  if (bad) out.push(bad);
  return out;
}

/** The profile as stored: positions rounded to about 10 km (0.1°). */
export const roundNear = (lat: number, lng: number) => ({ lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10 });

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
