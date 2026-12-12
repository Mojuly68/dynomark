import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { isNative } from '../lib/native';
import { CHALLENGES, REACTIONS, type ChallengeKind, type ClaimResult, type CrewApi, type CrewPost, type CrewProfile, type Person, type PostData, type ReactionKind, type Relation } from './types';

// Crew on Supabase. Row-level security in supabase/migrations decides who can read what; this file only
// asks. The URL and anon key are public by design (they identify the project, not a secret).

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const CREW_SERVER = !!(URL && KEY);

/** Apple's "Services ID"-free native flow: the bundle id is the client id. */
const APPLE_CLIENT_ID = 'com.studiovektor.dynomark';
/** Android: Google sign-in in a browser tab, back into the app through this link (AndroidManifest intent filter;
 *  also listed under Supabase → Authentication → URL Configuration → Redirect URLs). */
export const ANDROID_REDIRECT = 'com.studiovektor.dynomark://auth';
const IS_ANDROID = Capacitor.getPlatform() === 'android';

type Row = Record<string, unknown>;
const PROFILE = 'id, username, first_name, home_gym';
const toProfile = (r: Row | null | undefined): CrewProfile => ({ id: String(r?.id ?? ''), username: String(r?.username ?? ''), firstName: (r?.first_name as string | null) ?? null, homeGym: (r?.home_gym as string | null) ?? null });

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const randomNonce = () => Array.from(crypto.getRandomValues(new Uint8Array(24))).map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Android: open Google sign-in (Supabase OAuth, PKCE) in a browser tab and wait for the app link back.
 * Resolves 'cancelled' if the climber comes back to the app without finishing.
 */
async function googleOnAndroid(sb: SupabaseClient): Promise<'ok' | 'cancelled'> {
  const { App } = await import('@capacitor/app');
  const { Browser } = await import('@capacitor/browser');
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: ANDROID_REDIRECT, skipBrowserRedirect: true } });
  if (error || !data?.url) throw new Error(error?.message ?? 'Google sign-in is unavailable. Try again.');
  return new Promise((resolve, reject) => {
    let done = false;
    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    const handles: { remove: () => Promise<void> }[] = [];
    const finish = (fn: () => void) => { if (done) return; done = true; clearTimeout(resumeTimer); handles.forEach((h) => void h.remove()); void Browser.close().catch(() => {}); fn(); };
    App.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith(ANDROID_REDIRECT)) return;
      const q = new globalThis.URL(url.replace(ANDROID_REDIRECT, 'https://x/auth')).searchParams;
      const code = q.get('code');
      if (!code) { finish(() => (q.get('error') ? reject(new Error(q.get('error_description') ?? 'Sign-in failed.')) : resolve('cancelled'))); return; }
      const r = await sb.auth.exchangeCodeForSession(code);
      finish(() => (r.error ? reject(new Error(r.error.message)) : resolve('ok')));
    }).then((h) => handles.push(h));
    // Back in the app without the link (tab closed): give the link a moment to arrive, then call it cancelled.
    App.addListener('resume', () => { clearTimeout(resumeTimer); resumeTimer = setTimeout(() => finish(() => resolve('cancelled')), 2500); }).then((h) => handles.push(h));
    void Browser.open({ url: data.url, presentationStyle: 'popover' });
  });
}

let shared: SupabaseClient | null = null;
/** The signed-in Crew client, for Find partners (src/partners/live.ts). Null before Crew has started. */
export const crewClient = () => shared;

export function liveApi(): CrewApi {
  const sb: SupabaseClient = createClient(URL!, KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !isNative(), storageKey: 'dynomark.crew.auth', flowType: 'pkce' },
  });
  shared = sb;
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;
  const must = (r: { data: unknown; error: { message: string; code?: string } | null }): unknown => { if (r.error) throw new Error(r.error.message); return r.data; };

  const relations = async (me: string) => {
    const rows = must(await sb.from('friendships').select('requester, addressee, status')) as Row[];
    const map = new Map<string, Relation>();
    rows.forEach((r) => {
      const other = r.requester === me ? String(r.addressee) : String(r.requester);
      map.set(other, r.status === 'accepted' ? 'friend' : r.requester === me ? 'outgoing' : 'incoming');
    });
    return map;
  };

  const toPosts = (rows: Row[], me: string): CrewPost[] => rows.map((r) => {
    const rs = (r.reactions as Row[] | null) ?? [];
    const counts = Object.fromEntries(REACTIONS.map((k) => [k, rs.filter((x) => x.kind === k).length])) as Record<ReactionKind, number>;
    return { id: String(r.id), author: toProfile(r.author as Row), createdAt: String(r.created_at), data: r.data as PostData, counts, mine: rs.filter((x) => x.user_id === me).map((x) => x.kind as ReactionKind) };
  });
  const POST = 'id, created_at, data, author:profiles!posts_author_fkey(' + PROFILE + '), reactions(kind, user_id)';

  return {
    mode: 'live',
    async current() {
      const id = await uid();
      if (!id) return null;
      const r = must(await sb.from('profiles').select(PROFILE).eq('id', id).maybeSingle()) as Row | null;
      return r ? toProfile(r) : 'needs-username';
    },
    async signIn() {
      if (IS_ANDROID) return googleOnAndroid(sb);
      if (isNative()) {
        const { SignInWithApple } = await import('@capacitor-community/apple-sign-in');
        const raw = randomNonce();
        try {
          const res = await SignInWithApple.authorize({ clientId: APPLE_CLIENT_ID, redirectURI: 'https://studio-vektor.com/dynomark/', scopes: 'name', nonce: await sha256Hex(raw) });
          must(await sb.auth.signInWithIdToken({ provider: 'apple', token: res.response.identityToken, nonce: raw }));
          return 'ok';
        } catch (e) {
          const m = String((e as Error)?.message ?? e);
          if (/cancel|1001/i.test(m)) return 'cancelled';
          throw e;
        }
      }
      must(await sb.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo: window.location.href } }));
      return 'ok';
    },
    async signOut() {
      // Off the air first; signed out, the server would no longer know whose code to remove.
      try { await sb.rpc('nearby_stop'); } catch { /* it runs out by itself */ }
      await sb.auth.signOut();
    },
    async claimUsername(username, firstName): Promise<ClaimResult> {
      const id = await uid();
      if (!id) return { ok: false, reason: 'error' };
      const r = await sb.from('profiles').insert({ id, username, first_name: firstName || null });
      if (!r.error) return { ok: true };
      if (r.error.code === '23505') return { ok: false, reason: 'taken' };
      if (/reserved/.test(r.error.message)) return { ok: false, reason: 'reserved' };
      if (r.error.code === '23514') return { ok: false, reason: 'invalid' };
      return { ok: false, reason: 'error' };
    },
    async updateProfile(p) {
      const id = await uid();
      if (!id) return;
      const patch: Row = {};
      if (p.firstName !== undefined) patch.first_name = p.firstName || null;
      if (p.homeGym !== undefined) patch.home_gym = p.homeGym || null;
      must(await sb.from('profiles').update(patch).eq('id', id));
    },
    async people() {
      const me = await uid();
      if (!me) return [];
      const rel = await relations(me);
      if (!rel.size) return [];
      const rows = must(await sb.from('profiles').select(PROFILE).in('id', Array.from(rel.keys()))) as Row[];
      return rows.map((r): Person => ({ ...toProfile(r), relation: rel.get(String(r.id)) ?? 'none' }));
    },
    async search(q) {
      const me = await uid();
      const t = q.trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!me || t.length < 2) return [];
      const rows = must(await sb.from('profiles').select(PROFILE).ilike('username', t + '%').limit(10)) as Row[];
      const rel = await relations(me);
      // You can read the profiles you blocked (for the blocked list), but they stay out of search.
      const mine = must(await sb.from('blocks').select('blocked')) as Row[];
      const blocked = new Set(mine.map((b) => String(b.blocked)));
      return rows.filter((r) => !blocked.has(String(r.id))).map((r): Person => ({ ...toProfile(r), relation: String(r.id) === me ? 'self' : rel.get(String(r.id)) ?? 'none' }));
    },
    async request(id) {
      const me = await uid();
      const rel = me ? await relations(me) : new Map();
      if (rel.get(id) === 'incoming') { must(await sb.rpc('accept_friend', { from_user: id })); return; }
      must(await sb.from('friendships').insert({ requester: me, addressee: id }));
    },
    async accept(id) { must(await sb.rpc('accept_friend', { from_user: id })); },
    async remove(id) {
      const me = await uid();
      must(await sb.from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me})`));
    },
    async block(id) { const me = await uid(); must(await sb.from('blocks').insert({ blocker: me, blocked: id })); },
    async unblock(id) { const me = await uid(); must(await sb.from('blocks').delete().eq('blocker', me).eq('blocked', id)); },
    async blocked() {
      // The id comes from the block itself, so Unblock works even if the server hides the profile (empty username).
      const rows = must(await sb.from('blocks').select('blocked, profile:profiles!blocks_blocked_fkey(' + PROFILE + ')')) as Row[];
      return rows.map((r) => ({ ...toProfile(r.profile as Row | null), id: String(r.blocked) }));
    },
    async report(id, reason, postId) { const me = await uid(); must(await sb.from('reports').insert({ reporter: me, reported: id, reason, post_id: postId ?? null })); },
    async feed() {
      const me = await uid();
      if (!me) return [];
      const rows = must(await sb.from('posts').select(POST).order('created_at', { ascending: false }).limit(50)) as Row[];
      return toPosts(rows, me);
    },
    async postsBy(id) {
      const me = await uid();
      if (!me) return [];
      const since = new Date(Date.now() - 400 * 864e5).toISOString();
      const rows = must(await sb.from('posts').select(POST).eq('author', id).gte('created_at', since).order('created_at', { ascending: false }).limit(200)) as Row[];
      return toPosts(rows, me);
    },
    async publish(ref, data) {
      const me = await uid();
      const r = must(await sb.from('posts').upsert({ author: me, kind: 'session', local_ref: ref, data }, { onConflict: 'author,local_ref' }).select('id').single()) as Row;
      return String(r.id);
    },
    async unpublish(id) { must(await sb.from('posts').delete().eq('id', id)); },
    async react(postId, kind, on) {
      const me = await uid();
      if (on) must(await sb.from('reactions').upsert({ post_id: postId, user_id: me, kind }, { onConflict: 'post_id,user_id,kind', ignoreDuplicates: true }));
      else must(await sb.from('reactions').delete().eq('post_id', postId).eq('user_id', me).eq('kind', kind));
    },
    // Needs the 1.4 photos migration; without it everyone has initials and the photo setting is hidden.
    async photos() {
      const me = await uid();
      if (!me) return null;
      const r = await sb.from('crew_photos').select('id, photo');
      if (r.error) return null;
      return Object.fromEntries((r.data as Row[]).map((x) => [String(x.id), String(x.photo)]).filter(([, p]) => p.startsWith('data:image/jpeg;base64,')));
    },
    async setPhoto(photo) {
      const me = await uid();
      if (photo) must(await sb.from('crew_photos').upsert({ id: me, photo, updated_at: new Date().toISOString() }, { onConflict: 'id' }));
      else must(await sb.from('crew_photos').delete().eq('id', me));
    },
    // Both need the 1.4 migration; without it the app shows no suggestions and no switch.
    async suggestions() {
      const r = await sb.rpc('suggest_friends');
      if (r.error) return [];
      return ((r.data as Row[] | null) ?? []).map((x) => ({ ...toProfile(x), mutual: Number(x.mutual) || 0, sameGym: !!x.same_gym }));
    },
    async discoverable() {
      const me = await uid();
      if (!me) return null;
      const r = await sb.from('discoverable').select('id').eq('id', me).maybeSingle();
      return r.error ? null : !!r.data;
    },
    async setDiscoverable(on) {
      const me = await uid();
      if (on) must(await sb.from('discoverable').upsert({ id: me }, { onConflict: 'id', ignoreDuplicates: true }));
      else must(await sb.from('discoverable').delete().eq('id', me));
    },
    // Both need the 1.7 migration; without it the app hides plans and challenges.
    async plans() {
      const r = await sb.from('crew_plans').select('id, gym, at, author:profiles!crew_plans_author_fkey(' + PROFILE + '), joins:crew_plan_joins(who:profiles!crew_plan_joins_user_id_fkey(' + PROFILE + '))').order('at').limit(40);
      if (r.error) return null;
      return (r.data as unknown as Row[]).filter((x) => x.author).map((x) => ({ id: String(x.id), gym: String(x.gym), at: String(x.at), author: toProfile(x.author as Row), joined: ((x.joins as Row[] | null) ?? []).filter((j) => j.who).map((j) => toProfile(j.who as Row)) }));
    },
    async addPlan(gym, at) { must(await sb.from('crew_plans').insert({ gym: gym.slice(0, 80), at })); },
    async removePlan(id) { must(await sb.from('crew_plans').delete().eq('id', id)); },
    async joinPlan(id, on) {
      const me = await uid();
      if (on) must(await sb.from('crew_plan_joins').insert({ plan: id }));
      else must(await sb.from('crew_plan_joins').delete().eq('plan', id).eq('user_id', me));
    },
    async challenges() {
      const r = await sb.rpc('my_challenges');
      if (r.error) return null;
      return ((r.data as Row[] | null) ?? []).filter((x) => CHALLENGES.some((c) => c.id === x.kind)).map((x) => ({ id: String(x.id), owner: String(x.owner), kind: x.kind as ChallengeKind, starts: String(x.starts), ends: String(x.ends), joined: !!x.joined, mine: Number(x.mine) || 0, total: Number(x.total) || 0, members: Number(x.members) || 0, friends: ((x.friends as string[] | null) ?? []).map(String) }));
    },
    async startChallenge(kind, days) { must(await sb.rpc('start_challenge', { k: kind, days })); },
    async joinChallenge(id) { must(await sb.rpc('join_challenge', { c: id })); },
    async leaveChallenge(id) { must(await sb.rpc('leave_challenge', { c: id })); },
    async setMetres(id, metres) { must(await sb.rpc('set_challenge_metres', { c: id, m: metres })); },
    // Needs the 1.6 nearby migration; without it the app shows no Nearby.
    async nearbyReady() { return !!(await uid()) && !(await sb.rpc('nearby_find', { codes: [] })).error; },
    async nearbyStart(open) { return String(must(await sb.rpc('nearby_start', { open_to_all: open }))); },
    async nearbyFind(codes) { return ((must(await sb.rpc('nearby_find', { codes })) as Row[] | null) ?? []).map((r) => ({ ...toProfile(r), code: String(r.code) })); },
    async nearbyStop() { must(await sb.rpc('nearby_stop')); },
    async deleteAccount() { must(await sb.rpc('delete_my_account')); await sb.auth.signOut(); },
  };
}
