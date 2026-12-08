// Crew → Find partners: the climber profile other climbers can find (opt-in, 18+ only).
// No free text between climbers: requests use a fixed intro line, invites use fixed replies.
// Grades are stored as indexes into BOULDER_GRADES / ROUTE_GRADES; every reader sees them in their own grade system.

export type Level = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'beginner', label: 'Beginner' }, { id: 'intermediate', label: 'Intermediate' }, { id: 'advanced', label: 'Advanced' }, { id: 'expert', label: 'Expert' },
];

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
export type Where = 'indoor' | 'outdoor' | 'both';

export type RopeStyle = 'sport' | 'trad' | 'lead' | 'toprope';
export const ROPE_STYLES: { id: RopeStyle; label: string }[] = [{ id: 'sport', label: 'Sport' }, { id: 'trad', label: 'Trad' }, { id: 'lead', label: 'Lead' }, { id: 'toprope', label: 'Top rope' }];

export type Qual = 'tr-belay' | 'lead-belay' | 'lead-climb' | 'assisted' | 'outdoor-belay' | 'multipitch-belay' | 'trad-gear' | 'first-aid';
export const QUALS: { id: Qual; label: string; gymCanVerify: boolean }[] = [
  { id: 'tr-belay', label: 'Top-rope belay', gymCanVerify: true },
  { id: 'lead-belay', label: 'Lead belay', gymCanVerify: true },
  { id: 'lead-climb', label: 'Lead climbing', gymCanVerify: true },
  { id: 'assisted', label: 'Assisted-braking device (e.g. GriGri)', gymCanVerify: false },
  { id: 'outdoor-belay', label: 'Outdoor belaying', gymCanVerify: false },
  { id: 'multipitch-belay', label: 'Multi-pitch belaying', gymCanVerify: false },
  { id: 'trad-gear', label: 'Placing trad gear', gymCanVerify: false },
  { id: 'first-aid', label: 'First aid', gymCanVerify: false },
];
/** 'self' = the climber says so. 'gym' = the climber says a gym checked them (a belay card or test). Never inferred. */
export type QualSource = 'self' | 'gym';

/** Requirements a partner must meet. These filter people out; they are never points in the score. */
export type Need = 'lead-belay' | 'tr-belay' | 'certified';
export const NEEDS: { id: Need; label: string }[] = [
  { id: 'tr-belay', label: 'Must have top-rope belay experience' },
  { id: 'lead-belay', label: 'Must have lead belay experience' },
  { id: 'certified', label: 'Belay checked by a gym' },
];
export type Openness = 'beginners-ok' | 'prefer-experienced';

export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS: { id: Day; label: string; short: string }[] = [
  { id: 'mon', label: 'Monday', short: 'Mon' }, { id: 'tue', label: 'Tuesday', short: 'Tue' }, { id: 'wed', label: 'Wednesday', short: 'Wed' },
  { id: 'thu', label: 'Thursday', short: 'Thu' }, { id: 'fri', label: 'Friday', short: 'Fri' }, { id: 'sat', label: 'Saturday', short: 'Sat' }, { id: 'sun', label: 'Sunday', short: 'Sun' },
];
export type TimeOfDay = 'early' | 'morning' | 'afternoon' | 'evening' | 'flexible';
export const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'early', label: 'Early morning' }, { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' }, { id: 'evening', label: 'Evening' }, { id: 'flexible', label: 'Flexible' },
];
export type Duration = '1h' | '1-2h' | '2-3h' | '3h+';
export const DURATIONS: { id: Duration; label: string; min: number }[] = [{ id: '1h', label: '1 hour', min: 60 }, { id: '1-2h', label: '1–2 hours', min: 90 }, { id: '2-3h', label: '2–3 hours', min: 150 }, { id: '3h+', label: '3+ hours', min: 210 }];
export type Frequency = '1' | '2' | '3' | '4+' | 'flexible';
export const FREQUENCIES: { id: Frequency; label: string }[] = [{ id: '1', label: 'Once a week' }, { id: '2', label: 'Twice a week' }, { id: '3', label: 'Three times a week' }, { id: '4+', label: 'Four or more' }, { id: 'flexible', label: 'Flexible' }];
export type Status = 'now' | 'week' | 'regular' | 'occasional' | 'not-looking';
export const STATUSES: { id: Status; label: string }[] = [
  { id: 'now', label: 'Looking for a partner now' }, { id: 'week', label: 'Looking this week' }, { id: 'regular', label: 'Looking for a regular partner' },
  { id: 'occasional', label: 'Available now and then' }, { id: 'not-looking', label: 'Not looking right now' },
];

export type Goal = 'grades' | 'flash' | 'onsight' | 'endurance' | 'fingers' | 'technique' | 'footwork' | 'lead' | 'project' | 'outdoor' | 'comp' | 'comeback' | 'partners' | 'new-gyms';
export const GOALS: { id: Goal; label: string }[] = [
  { id: 'grades', label: 'Climb harder grades' }, { id: 'flash', label: 'Flash more' }, { id: 'onsight', label: 'Onsight more' }, { id: 'endurance', label: 'Endurance' },
  { id: 'fingers', label: 'Finger strength' }, { id: 'technique', label: 'Technique' }, { id: 'footwork', label: 'Footwork' }, { id: 'lead', label: 'Better lead climbing' },
  { id: 'project', label: 'Finish a long-term project' }, { id: 'outdoor', label: 'Start climbing outdoors' }, { id: 'comp', label: 'Prepare for a competition' },
  { id: 'comeback', label: 'Coming back after a break' }, { id: 'partners', label: 'Find regular partners' }, { id: 'new-gyms', label: 'Explore new gyms' },
];

export type Approach = 'social' | 'performance' | 'training' | 'project' | 'adventure' | 'technique' | 'competitive';
export const APPROACHES: { id: Approach; label: string }[] = [
  { id: 'social', label: 'Casual and social' }, { id: 'performance', label: 'Focused on performance' }, { id: 'training', label: 'Training' }, { id: 'project', label: 'Projecting' },
  { id: 'adventure', label: 'Adventure' }, { id: 'technique', label: 'Technique' }, { id: 'competitive', label: 'Competitive' },
];
export type PartnerKind = 'similar' | 'stronger' | 'newer' | 'patient' | 'motivating' | 'social' | 'quiet' | 'easygoing';
export const PARTNER_KINDS: { id: PartnerKind; label: string }[] = [
  { id: 'similar', label: 'Similar level' }, { id: 'stronger', label: 'More experienced' }, { id: 'newer', label: 'Less experienced' }, { id: 'patient', label: 'Patient and encouraging' },
  { id: 'motivating', label: 'Motivating' }, { id: 'social', label: 'Social' }, { id: 'quiet', label: 'Quiet and focused' }, { id: 'easygoing', label: 'Flexible and easygoing' },
];
export type SessionWay = 'warmup' | 'share-beta' | 'no-beta' | 'project-together' | 'structured' | 'breaks' | 'minimal-downtime';
export const SESSION_WAYS: { id: SessionWay; label: string }[] = [
  { id: 'warmup', label: 'Warm up together' }, { id: 'share-beta', label: 'Share beta' }, { id: 'no-beta', label: 'No beta unless asked' }, { id: 'project-together', label: 'Work projects together' },
  { id: 'structured', label: 'Structured training' }, { id: 'breaks', label: 'Plenty of breaks' }, { id: 'minimal-downtime', label: 'Minimal downtime' },
];

export const RADII = [5, 10, 25, 50, 100] as const;
export type Radius = (typeof RADII)[number];

/** A gym from the DYNOMARK directory. Gyms and crags the climber added themselves are never sent (they stay private). */
export interface GymRef { id: string; name: string; city: string; lat?: number; lng?: number }

/** Sections a climber can show to everyone listed, only to their crew, or to nobody. */
export type Section = 'photo' | 'about' | 'grades' | 'experience' | 'belay' | 'gyms' | 'availability' | 'goals' | 'style' | 'log';
export type Shown = 'everyone' | 'crew' | 'hidden';
export const SECTIONS: { id: Section; label: string }[] = [
  { id: 'photo', label: 'Photo' }, { id: 'about', label: 'About me' }, { id: 'grades', label: 'Grades' }, { id: 'experience', label: 'Experience' },
  { id: 'belay', label: 'Belay and safety' }, { id: 'gyms', label: 'Gyms' }, { id: 'availability', label: 'Availability' }, { id: 'goals', label: 'Goals' },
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

export interface RouteGrades { comfy?: number; redpoint?: number; onsight?: number; flash?: number; lo?: number; hi?: number }
export interface BoulderGrades { comfy?: number; top?: number; flash?: number; lo?: number; hi?: number; project?: number }

export interface PartnerProfile {
  v: 1;
  /** Shown in Find. Off by default; can be switched off any time (deactivate). */
  listed: boolean;
  /** The climber confirmed they are 18 or older. Never shown, only checked. */
  adult: boolean;
  /** Steps finished in the profile editor, so a half-done profile can be picked up later. */
  done: number[];
  about: { bio: string; city: string; area: string; languages: string[]; pronouns: string };
  experience: { years?: number; level?: Level; route?: Level; boulder?: Level; outdoor?: Level; rope: RopeStyle[] };
  route: RouteGrades;
  boulder: BoulderGrades;
  disciplines: Discipline[];
  where?: Where;
  belay: Partial<Record<Qual, QualSource>>;
  needs: Need[];
  openness: Openness[];
  gyms: { primary?: GymRef; secondary: GymRef[]; willing: GymRef[]; crags: string[]; radius: Radius };
  /** Rounded to about 10 km. From the primary gym, or the climber's own position if they asked; never an address. */
  near?: { lat: number; lng: number };
  availability: { days: Day[]; times: TimeOfDay[]; duration?: Duration; frequency?: Frequency; status: Status };
  goals: { list: Goal[]; text: string };
  style: { approach: Approach[]; partner: PartnerKind[]; session: SessionWay[] };
  /** What matters most when matching: 1 = normal, 2 = more. */
  priority: Partial<Record<MatchPart, 1 | 2>>;
  show: Record<Section, Shown>;
  log: { share: Partial<Record<LogStat, boolean>>; values: LogValues; at?: string };
}

export type MatchPart = 'grades' | 'place' | 'availability' | 'style' | 'experience' | 'goals';

export const blankProfile = (): PartnerProfile => ({
  v: 1, listed: false, adult: false, done: [],
  about: { bio: '', city: '', area: '', languages: [], pronouns: '' },
  experience: { rope: [] },
  route: {}, boulder: {},
  disciplines: [], belay: {}, needs: [], openness: [],
  gyms: { secondary: [], willing: [], crags: [], radius: 25 },
  availability: { days: [], times: [], status: 'occasional' },
  goals: { list: [], text: '' },
  style: { approach: [], partner: [], session: [] },
  priority: {},
  show: { photo: 'everyone', about: 'everyone', grades: 'everyone', experience: 'everyone', belay: 'everyone', gyms: 'everyone', availability: 'everyone', goals: 'everyone', style: 'everyone', log: 'crew' },
  log: { share: {}, values: {} },
});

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
// Text the climber types: bio, city, area, goal. Strangers can read it, so no contact details, links or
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
export const TEXT_MAX = { bio: 280, city: 40, area: 40, goal: 160, pronouns: 20, crag: 60 } as const;

export const PRONOUNS = ['she/her', 'he/him', 'they/them', 'she/they', 'he/they'];
export const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Mandarin', 'Cantonese', 'Japanese', 'Korean', 'Hindi', 'Vietnamese', 'Tagalog', 'Arabic', 'Russian', 'Dutch', 'Polish', 'Swedish', 'Hebrew', 'Turkish'];

/** Steps of the profile editor. */
export const STEPS = ['Basics', 'Experience and grades', 'Disciplines', 'Belay and safety', 'Gyms', 'Availability', 'Goals', 'How you climb'] as const;

/** What a profile still needs before it can be listed. */
export function listProblems(p: PartnerProfile): string[] {
  const out: string[] = [];
  if (!p.adult) out.push('Confirm you’re 18 or older');
  if (!p.about.city.trim()) out.push('Add your city');
  if (!p.disciplines.length) out.push('Pick at least one discipline');
  if (p.route.comfy == null && p.boulder.comfy == null) out.push('Add a comfortable grade');
  if (!p.gyms.primary && !p.gyms.crags.length) out.push('Choose a primary gym');
  const bad = [textProblem(p.about.bio, TEXT_MAX.bio), textProblem(p.about.city, TEXT_MAX.city), textProblem(p.about.area, TEXT_MAX.area), textProblem(p.goals.text, TEXT_MAX.goal), textProblem(p.about.pronouns, TEXT_MAX.pronouns), ...p.gyms.crags.map((c) => textProblem(c, TEXT_MAX.crag))].find(Boolean);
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
