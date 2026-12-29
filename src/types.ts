// Data model for DYNOMARK. Every record is plain JSON so the local store can later be
// swapped for an API + database without changing the screens (see store/storage.ts).

export type ID = string;
export type ISODate = string;

export type Discipline = 'bouldering' | 'top-rope' | 'lead' | 'auto-belay' | 'rope';
export type ClimbType = 'route' | 'boulder';
export type RouteOutcome = 'onsight' | 'flash' | 'redpoint' | 'project' | 'repeat';
export type BoulderOutcome = 'flash' | 'sent' | 'project' | 'repeat';
export type Outcome = RouteOutcome | BoulderOutcome;
export type WallAngle = 'slab' | 'vertical' | 'overhang' | 'roof';
export type RopeStyle = 'lead' | 'top-rope';
export type Feel = 'soft' | 'on' | 'hard';
/** Gym operator (chain) name, or 'Custom' for gyms the climber added. */
export type Brand = string;

export interface User {
  id: ID;
  name: string;
  /** True while the account holds generated sample data. */
  isDemo: boolean;
  createdAt: ISODate;
  /** Profile photo as a small JPEG data URL (256×256), kept on this device only. */
  photo?: string;
  /** Body measurements are stored in metric and shown in the climber's chosen units. */
  weightKg?: number;
  heightCm?: number;
  gender?: Gender;
  /** Free text when gender is 'self'. */
  genderText?: string;
  experience?: Experience;
}

export type Gender = 'woman' | 'man' | 'nonbinary' | 'self' | 'undisclosed';
export type Experience = 'new' | 'beginner' | 'intermediate' | 'advanced' | 'elite';

export interface Gym {
  id: ID;
  name: string;
  brand: Brand;
  city: string;
  state: string;
  address?: string;
  website: string;
  /** Disciplines the gym's own site states. null = not stated there. */
  disciplines: Discipline[] | null;
  disciplinesSource: 'gym-site' | null;
  amenities: string[];
  description?: string;
  custom?: boolean;
  /** ISO country code. Absent = US (gyms saved before the worldwide directory). */
  country?: string;
  region?: string;
  postal?: string;
  lat?: number;
  lng?: number;
  /** The position is the town's, not the building's. */
  approx?: boolean;
  /** The city is the nearest town, not the stated one. */
  near?: boolean;
  facilities?: string[];
  /** Date the gym was last confirmed on its own website. */
  verified?: string;
  /** Where the listing comes from. */
  listed?: 'operator' | 'osm';
  /** An outdoor crag or area the climber added, not a gym. */
  outdoor?: boolean;
}

/** The climber's own corrections and notes for a gym. */
export interface GymOverride {
  disciplines?: Discipline[];
  /** Grade steps to add when comparing this gym with others (e.g. -1 = soft). */
  gradeAdjust?: number;
  gradeNote?: string;
  /** Wall resets the climber noted, newest last. */
  resets?: { at: ISODate; wall?: string }[];
  /** Height of the route walls in metres, for Crew challenges. */
  wallM?: number;
}

export interface Goal {
  id: ID;
  kind: 'grade' | 'project' | 'sends' | 'weekly';
  createdAt: ISODate;
  /** Day (YYYY-MM-DD) to reach it by. */
  by?: string;
  doneAt?: ISODate;
  type?: ClimbType;
  idx?: number;
  target?: number;
  projectId?: ID;
  name?: string;
}

export interface Session {
  id: ID;
  gymId: ID;
  startedAt: ISODate;
  endedAt: ISODate | null;
  notes?: string;
  plan?: SessionPlan;
  /** Saved to Apple Health as a workout. */
  inHealth?: boolean;
  isDemo?: boolean;
}

export type PlanKind = 'project' | 'hard' | 'volume' | 'easy';
export interface PlanItem {
  id: string;
  /** grade = exactly this grade, upto = this grade or easier, project = tries on one project. */
  match: 'grade' | 'upto' | 'project';
  idx: number;
  count: number;
  projectId?: ID;
  warmup?: boolean;
  /** Counts tries instead of climbs. */
  tries?: boolean;
  note?: string;
}
export interface SessionPlan { kind: PlanKind; type: ClimbType; base: number; items: PlanItem[] }

export interface Climb {
  id: ID;
  sessionId: ID;
  gymId: ID;
  type: ClimbType;
  /** Label as logged, e.g. "V5", "5.11a" or a custom gym grade. */
  grade: string;
  /** Position on the standard scale used for stats; null if it can't be placed. */
  gradeIdx: number | null;
  outcome: Outcome;
  attempts: number;
  ropeStyle?: RopeStyle;
  color?: string;
  angle?: WallAngle;
  styles: string[];
  name?: string;
  notes?: string;
  feel?: Feel;
  /** File names from versions before 1.5, which didn't keep the files. */
  media?: string[];
  /** Photos and videos kept on this device (lib/media.ts). */
  clips?: Media[];
  projectId?: ID;
  /** Warm-up climb: counts toward volume, left out of grade averages and send rates. */
  warmup?: boolean;
  at: ISODate;
  isDemo?: boolean;
}

/** A photo or video. The file is on this device; the log only refers to it. */
export interface Media {
  id: ID;
  kind: 'photo' | 'video';
  ext: string;
  at: ISODate;
  size: number;
  seconds?: number;
}

export interface ProjectAttempt {
  id: ID;
  date: ISODate;
  tries: number;
  /** How far up the climb you got, 0-100. 100 = sent. */
  highPoint: number;
  note?: string;
}

export interface Project {
  id: ID;
  gymId: ID;
  type: ClimbType;
  name: string;
  grade: string;
  gradeIdx: number | null;
  startedAt: ISODate;
  status: 'active' | 'sent' | 'abandoned';
  sentAt?: ISODate;
  /** Shelved because the wall was reset. */
  resetAt?: ISODate;
  notes?: string;
  attempts: ProjectAttempt[];
  /** File names from versions before 1.5, which didn't keep the files. */
  videos: string[];
  clips?: Media[];
  isDemo?: boolean;
}

export type ExerciseKind = 'weight_reps' | 'weight_time' | 'reps' | 'time';
export type ExerciseCategory = 'fingers' | 'pull' | 'core' | 'push' | 'mobility' | 'endurance' | 'power' | 'grip';

export interface Exercise {
  id: ID;
  name: string;
  category: ExerciseCategory;
  kind: ExerciseKind;
  defaultRest: number;
  custom?: boolean;
  /** The climber's own description, for custom exercises. */
  about?: string;
}

export interface TrainingSet {
  weight?: number;
  reps?: number;
  seconds?: number;
  done: boolean;
}

export interface TrainingEntry {
  id: ID;
  exerciseId: ID;
  sets: TrainingSet[];
  notes?: string;
}

export interface TrainingSession {
  id: ID;
  name: string;
  startedAt: ISODate;
  endedAt: ISODate | null;
  routineId?: ID;
  entries: TrainingEntry[];
  /** Body weight when the workout was finished, for % body weight on hangs. */
  bodyWeightKg?: number;
  isDemo?: boolean;
}

/** A max pull on a force gauge. Forces are stored in kg. */
export interface StrengthTest {
  id: ID;
  at: ISODate;
  hand: 'left' | 'right' | 'both';
  peakKg: number;
  /** Best three-second average, when the pull lasted that long. */
  avgKg?: number;
  bodyWeightKg?: number;
}

export interface Routine {
  id: ID;
  name: string;
  exerciseIds: ID[];
}

/** Derived from climbs on demand; the type is here so a backend can store them. */
export interface PersonalRecord {
  id: string;
  label: string;
  value: string;
  date: ISODate;
  gymId?: ID;
}

export interface Achievement {
  id: string;
  label: string;
  detail: string;
  date: ISODate;
  type: ClimbType | 'session' | 'streak';
}

export interface Settings {
  /** 'system' follows the phone's light or dark setting. */
  theme: 'dark' | 'light' | 'system';
  units: 'lb' | 'kg';
  /** Grade systems to show. Absent = YDS and V-scale. Stored climbs never change. */
  gradeRoute?: 'yds' | 'french' | 'uiaa' | 'scand' | 'aus';
  gradeBoulder?: 'v' | 'font';
  currentGymId: ID | null;
  /** My Gyms: the climber's regular gyms. */
  favorites: ID[];
  /** The gym preselected at the start of a new day. */
  defaultGymId?: ID;
  /** Two-letter US state the climber picked; the gym picker shows this state's gyms. */
  homeState?: string;
  /** DYNOMARK Pro. Absent = free. `source: 'preview'` is the testing switch, not a purchase. */
  pro?: ProState;
}

export type ProPlan = 'year' | 'month' | 'life';
export interface ProState {
  plan: ProPlan;
  since: ISODate;
  /** preview = testing switch, store = paid through the App Store / Google Play, founder = first downloaded 1.0 or before the founder deadline (lib/membership.ts). */
  source: 'preview' | 'store' | 'founder';
}

export interface AppData {
  version: 1;
  user: User;
  customGyms: Gym[];
  /** Directory gyms the climber has chosen or opened, kept with the log so they always have a name. */
  savedGyms?: Gym[];
  gymOverrides: Record<ID, GymOverride>;
  sessions: Session[];
  climbs: Climb[];
  projects: Project[];
  exercises: Exercise[];
  routines: Routine[];
  training: TrainingSession[];
  strength?: StrengthTest[];
  goals?: Goal[];
  settings: Settings;
  activeSessionId: ID | null;
  activeTrainingId: ID | null;
}
