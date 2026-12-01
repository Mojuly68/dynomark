// Crew: friends see each other's posted session summaries and react with a tap. No comments, ever.
// The full climbing log never leaves the phone; a post holds only the fields the climber switched on.

export type ReactionKind = 'allez' | 'send' | 'crusher' | 'clean' | 'respect';
export const REACTIONS: ReactionKind[] = ['allez', 'send', 'crusher', 'clean', 'respect'];

export interface CrewProfile {
  id: string;
  username: string;
  firstName?: string | null;
  homeGym?: string | null;
}

/** A record set in this session. Grades are V or YDS; each reader sees their own system. */
export interface CrewRecord {
  k: 'boulder' | 'route' | 'climbs' | 'sends' | 'flashes' | 'lead' | 'streak';
  /** Grade, for boulder, route and lead. */
  g?: string;
  /** Count, for the rest. */
  n?: number;
}

export interface PyramidRow { g: string; sent: number; tried: number }

/** What a post can contain. Every field except the counts is optional: it is only there if the climber shared it. */
export interface PostData {
  /** Day the session happened (ISO), so the feed can say "Tue" even if it was posted later. */
  at: string;
  gym?: string;
  durationMin?: number;
  /** 'boulder', 'route' or 'mixed', for the label on the card. */
  style: 'boulder' | 'route' | 'mixed';
  climbs: number;
  sends: number;
  topBoulder?: string;
  topRoute?: string;
  flashes?: number;
  attempts?: number;
  pyramid?: PyramidRow[];
  project?: { name: string; grade: string; tries: number; sessions: number };
  /** Personal records and firsts from this session (1.4). Older versions ignore it. */
  records?: CrewRecord[];
}

export interface CrewPost {
  id: string;
  author: CrewProfile;
  createdAt: string;
  data: PostData;
  counts: Record<ReactionKind, number>;
  mine: ReactionKind[];
}

export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';

export interface Person extends CrewProfile { relation: Relation }

export interface Suggestion extends CrewProfile { mutual: number; sameGym: boolean }

/** "At this gym at this time." Seen by friends, gone that night. */
export interface CrewPlan { id: string; author: CrewProfile; gym: string; at: string; joined: CrewProfile[] }

export type ChallengeKind = 'eiffel' | 'burj' | 'elcap' | 'everest';
export const CHALLENGES: { id: ChallengeKind; label: string; metres: number }[] = [
  { id: 'eiffel', label: 'The Eiffel Tower', metres: 330 },
  { id: 'burj', label: 'Burj Khalifa', metres: 828 },
  { id: 'elcap', label: 'El Capitan', metres: 900 },
  { id: 'everest', label: 'Everest from the sea', metres: 8849 },
];
/** Team total and your own part. `friends` = members you are friends with. */
export interface CrewChallenge { id: string; owner: string; kind: ChallengeKind; starts: string; ends: string; joined: boolean; mine: number; total: number; members: number; friends: string[] }
/** Someone close by, with the code their phone sends out. */
export type NearbyPerson = CrewProfile & { code: string };

export type ClaimResult = { ok: true } | { ok: false; reason: 'taken' | 'reserved' | 'invalid' | 'error' };

/** Everything the Crew screens need from a backend. Two implementations: Supabase (live) and a local demo. */
export interface CrewApi {
  /** 'live' talks to the Crew server; 'demo' is sample data on this device for the web preview. */
  mode: 'live' | 'demo';
  /** Signed-in profile, 'needs-username' after sign-in but before a username is claimed, or null when signed out. */
  current(): Promise<CrewProfile | 'needs-username' | null>;
  signIn(): Promise<'ok' | 'cancelled'>;
  signOut(): Promise<void>;
  claimUsername(username: string, firstName?: string): Promise<ClaimResult>;
  updateProfile(p: { firstName?: string | null; homeGym?: string | null }): Promise<void>;
  people(): Promise<Person[]>;
  search(q: string): Promise<Person[]>;
  request(id: string): Promise<void>;
  accept(id: string): Promise<void>;
  /** Declines a request, cancels one you sent, or ends a friendship. */
  remove(id: string): Promise<void>;
  block(id: string): Promise<void>;
  unblock(id: string): Promise<void>;
  blocked(): Promise<CrewProfile[]>;
  report(id: string, reason: string, postId?: string): Promise<void>;
  feed(): Promise<CrewPost[]>;
  postsBy(id: string): Promise<CrewPost[]>;
  /** Posts (or re-posts) a summary for a local session; returns the post id. */
  publish(localRef: string, data: PostData): Promise<string>;
  unpublish(postId: string): Promise<void>;
  react(postId: string, kind: ReactionKind, on: boolean): Promise<void>;
  /** Profile photos you may see (your own and your friends'), by id; null if the server doesn't offer photos. */
  photos(): Promise<Record<string, string> | null>;
  setPhoto(dataUrl: string | null): Promise<void>;
  /** People you may know: friends of friends and climbers at your home gym who chose to be suggested. Empty if the server doesn't offer it. */
  suggestions(): Promise<Suggestion[]>;
  /** Whether this climber can be suggested to others; null if the server doesn't offer it. */
  discoverable(): Promise<boolean | null>;
  setDiscoverable(on: boolean): Promise<void>;
  /** Plans you may see; null if the server doesn't offer them. */
  plans(): Promise<CrewPlan[] | null>;
  addPlan(gym: string, at: string): Promise<void>;
  removePlan(id: string): Promise<void>;
  joinPlan(id: string, on: boolean): Promise<void>;
  /** Challenges you are in or can join; null if the server doesn't offer them. */
  challenges(): Promise<CrewChallenge[] | null>;
  startChallenge(kind: ChallengeKind, days: number): Promise<void>;
  joinChallenge(id: string): Promise<void>;
  leaveChallenge(id: string): Promise<void>;
  setMetres(id: string, metres: number): Promise<void>;
  /** Whether the server offers Nearby. */
  nearbyReady(): Promise<boolean>;
  /** A fresh code to send out; `open` = also to climbers who aren't friends. */
  nearbyStart(open: boolean): Promise<string>;
  nearbyFind(codes: string[]): Promise<NearbyPerson[]>;
  nearbyStop(): Promise<void>;
  deleteAccount(): Promise<void>;
}
