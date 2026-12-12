// Find partners on Supabase. Who may see what is decided on the server (row-level security and the
// security-definer functions in supabase/migrations/20261208000000_crew_partners.sql); this file only asks.
import { crewClient } from '../crew/live';
import { readSaved, writeSaved, type PartnerApi } from './api';
import { roundNear, type Climber, type Invite, type PartnerProfile } from './model';

type Row = Record<string, unknown>;
const person = (r: Row | undefined) => ({ id: String(r?.id ?? ''), username: String(r?.username ?? ''), firstName: (r?.first_name as string | null) ?? null });
const toClimber = (r: Row): Climber => ({
  id: String(r.id), username: String(r.username), firstName: (r.first_name as string | null) ?? null,
  p: (r.data as Partial<PartnerProfile>) ?? {},
  km: r.km == null ? undefined : Number(r.km),
  relation: (r.relation as Climber['relation']) ?? 'none',
  intro: r.intro == null ? undefined : Number(r.intro),
  activeDays: r.active_days == null ? undefined : Number(r.active_days),
});
const toInvite = (r: Row): Invite => ({
  id: String(r.id), from: person(r.from_profile as Row), to: person(r.to_profile as Row),
  gym: { id: String(r.gym_id), name: String(r.gym_name) }, at: String(r.at), durationMin: Number(r.duration_min),
  discipline: r.discipline as Invite['discipline'], note: r.note == null ? undefined : Number(r.note),
  status: r.status as Invite['status'], replies: (r.replies as Invite['replies']) ?? [], createdAt: String(r.created_at),
});

export function livePartners(): PartnerApi {
  const sb = () => { const c = crewClient(); if (!c) throw new Error('Crew is not signed in.'); return c; };
  const must = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
  const uid = async () => (await sb().auth.getSession()).data.session?.user.id ?? null;
  const READ = 'dynomark.partners.read';
  const read = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(READ) ?? '{}'); } catch { return {}; } };

  return {
    mode: 'live',
    async mine() {
      const me = await uid();
      if (!me) return null;
      const rows = must(await sb().from('partner_profiles').select('data').eq('id', me).limit(1)) as Row[];
      return (rows[0]?.data as PartnerProfile) ?? null;
    },
    async save(p) {
      const me = await uid();
      if (!me) throw new Error('Sign in to Crew first.');
      const near = p.near ? roundNear(p.near.lat, p.near.lng) : null;
      must(await sb().from('partner_profiles').upsert({ id: me, data: { ...p, near }, listed: p.listed && p.adult, adult: p.adult, near_lat: near?.lat ?? null, near_lng: near?.lng ?? null, primary_gym: p.gyms.primary?.id ?? null }));
    },
    async find(q) {
      if (q.page === 0 && !q.quiet) void sb().rpc('partner_touch').then(() => undefined, () => undefined); // "active recently", in days only
      const rows = must(await sb().rpc('find_partners', { lat: q.near?.lat ?? null, lng: q.near?.lng ?? null, max_km: q.maxKm, page: q.page })) as Row[];
      return { climbers: rows.slice(0, 20).map(toClimber), more: rows.length > 20 };
    },
    async climber(id) {
      const rows = must(await sb().rpc('partner_view', { target: id })) as Row[];
      return rows[0] ? toClimber(rows[0]) : null;
    },
    async request(id, intro) { must(await sb().rpc('partner_request', { target: id, intro })); },
    async requests() { return (must(await sb().rpc('partner_requests')) as Row[]).map(toClimber); },
    async invites() { return (must(await sb().rpc('my_invites')) as Row[]).map(toInvite); },
    async invite(to, i) { must(await sb().rpc('invite_create', { target: to, gym_id: i.gym.id, gym_name: i.gym.name, at: i.at, duration_min: i.durationMin, discipline: i.discipline, note: i.note ?? null })); },
    async answer(id, status) { must(await sb().rpc('invite_answer', { invite: id, answer: status })); },
    async reply(id, code) { must(await sb().rpc('invite_reply', { invite: id, code })); },
    async unread() {
      const me = await uid();
      const r = read();
      return (await this.invites()).filter((i) => i.to.id === me && i.status === 'pending' && !r[i.id]).length;
    },
    async markRead(ids) { const r = read(); ids.forEach((id) => { r[id] = new Date().toISOString(); }); try { localStorage.setItem(READ, JSON.stringify(r)); } catch { /* ignore */ } },
    saved: readSaved,
    setSaved: writeSaved,
  };
}
