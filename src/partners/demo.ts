// Demo partners for the web preview: sample climbers around the San Francisco Bay, stored on this device only.
// Every card and profile says "Sample climber". Store builds never load this file.
import { blankProfile, distanceKm, fits, type Climber, type GymRef, type Invite, type PartnerProfile } from './model';
import { readSaved, writeSaved, type PartnerApi } from './api';

const KEY = 'dynomark.partners.demo';
const CREW_KEY = 'dynomark.crew.demo';

const G: Record<string, GymRef> = {
  iron: { id: 'ts-berkeley-ironworks', name: 'Berkeley Ironworks', city: 'Berkeley', lat: 37.8508, lng: -122.2925 },
  dog: { id: 'ts-dogpatch', name: 'Dogpatch Boulders', city: 'San Francisco', lat: 37.7566, lng: -122.3878 },
  mc: { id: 'ts-mission-cliffs', name: 'Mission Cliffs', city: 'San Francisco', lat: 37.7607, lng: -122.4124 },
  pipe: { id: 'ts-pacific-pipe', name: 'Pacific Pipe', city: 'Oakland', lat: 37.816, lng: -122.2887 },
  gw: { id: 'ts-gwpc', name: 'Great Western Power Co.', city: 'Oakland', lat: 37.769, lng: -122.221 },
  mosaic: { id: 'osm-n10205094246', name: 'Mosaic Boulders', city: 'Berkeley', lat: 37.8674, lng: -122.2588 },
  bridges: { id: 'bridges', name: 'Bridges Rock Gym', city: 'El Cerrito', lat: 37.9001, lng: -122.3074 },
  mvsf: { id: 'mv-san-francisco', name: 'Movement San Francisco', city: 'San Francisco', lat: 37.8044, lng: -122.4684 },
  belmont: { id: 'mv-belmont', name: 'Movement Belmont', city: 'Belmont', lat: 37.529, lng: -122.2876 },
  studio: { id: 'ts-the-studio', name: 'The Studio', city: 'San Jose', lat: 37.3303, lng: -121.8858 },
};
const at = (g: GymRef) => ({ lat: Math.round(g.lat! * 10) / 10, lng: Math.round(g.lng! * 10) / 10 });

/** A sample profile: blank, then the given parts. */
function sp(x: Partial<PartnerProfile> & { primary: GymRef }): PartnerProfile {
  const b = blankProfile();
  return {
    ...b, ...x, listed: true, adult: true, done: [0, 1, 2, 3, 4, 5],
    about: { ...b.about, ...x.about },
    gyms: { secondary: [], ...x.gyms, primary: x.primary },
    near: at(x.primary),
    availability: { ...b.availability, ...x.availability },
    style: { ...b.style, ...x.style },
    log: x.log ?? b.log,
  } as PartnerProfile;
}

const SAMPLES: { id: string; username: string; firstName: string; active: number; p: PartnerProfile }[] = [
  { id: 'd-priya', username: 'priya_sends', firstName: 'Priya', active: 0, p: sp({ me: { gender: 'female', age: '26-35' }, primary: G.dog, about: { bio: 'Mostly bouldering after work. Always happy to share beta on the overhang.', city: 'San Francisco', area: 'Potrero Hill', languages: ['English', 'Hindi'], pronouns: 'she/her' }, boulder: { comfy: 5, lo: 4, hi: 7 }, route: { comfy: 7 }, belay: { 'tr-belay': 'gym' }, availability: { days: ['tue', 'thu', 'sat'], times: ['evening', 'morning'] }, style: { approach: ['project', 'social'] }, log: { share: { topBoulder: true, perWeek: true }, values: { topBoulder: 6, perWeek: 2.6 } } }) },
  { id: 'd-alex', username: 'alex_lead', firstName: 'Alex', active: 1, p: sp({ me: { gender: 'male', age: '36-45' }, primary: G.iron, gyms: { secondary: [G.pipe, G.mosaic] }, about: { bio: 'Sport and lead, some trad. Looking for a steady lead belayer for weekday evenings.', city: 'Berkeley', area: '', languages: ['English'], pronouns: '' }, route: { comfy: 10, lo: 8, hi: 12 }, boulder: { comfy: 5 }, belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym' }, availability: { days: ['mon', 'wed', 'thu'], times: ['evening'] }, style: { approach: ['performance', 'training'] } }) },
  { id: 'd-jonah', username: 'jonah_m', firstName: 'Jonah', active: 2, p: sp({ me: { gender: 'male', age: '26-35' }, primary: G.iron, about: { bio: 'Strong-ish boulderer, slowly learning to lead. Patient with newer climbers.', city: 'Berkeley', area: 'Elmwood', languages: ['English', 'Spanish'], pronouns: 'he/him' }, boulder: { comfy: 7, lo: 5, hi: 9 }, route: { comfy: 9 }, belay: { 'tr-belay': 'gym', 'lead-belay': 'self' }, availability: { days: ['mon', 'tue', 'wed', 'thu', 'fri'], times: ['early', 'evening'] }, style: { approach: ['training', 'project'] } }) },
  { id: 'd-ana', username: 'ana_onsight', firstName: 'Ana', active: 0, p: sp({ me: { gender: 'female', age: '26-35' }, primary: G.mc, about: { bio: 'Rope climber, love long endurance routes. Weekends I try to get outside.', city: 'San Francisco', area: 'Mission', languages: ['English', 'Portuguese'], pronouns: 'she/they' }, route: { comfy: 8, lo: 7, hi: 10 }, belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym' }, availability: { days: ['sat', 'sun', 'wed'], times: ['morning', 'afternoon'] }, style: { approach: ['adventure', 'social'] } }) },
  { id: 'd-kofi', username: 'kofi_climbs', firstName: 'Kofi', active: 3, p: sp({ me: { gender: 'male', age: '18-25' }, primary: G.pipe, gyms: { secondary: [G.gw] }, about: { bio: 'Climbing for a year. Top rope mostly, learning to lead belay.', city: 'Oakland', area: '', languages: ['English', 'French'], pronouns: 'he/him' }, route: { comfy: 3 }, boulder: { comfy: 2 }, belay: { 'tr-belay': 'gym' }, availability: { days: ['tue', 'thu', 'sun'], times: ['evening', 'afternoon'] }, style: { approach: ['social', 'project'] } }) },
  { id: 'd-mei', username: 'mei_crimps', firstName: 'Mei', active: 1, p: sp({ me: { gender: 'female', age: '18-25' }, primary: G.dog, gyms: { secondary: [G.mc] }, about: { bio: 'Comp-style boulders and board sessions. Quiet sessions, lots of tries.', city: 'San Francisco', area: '', languages: ['English', 'Mandarin'], pronouns: '' }, boulder: { comfy: 6, lo: 5, hi: 8 }, availability: { days: ['mon', 'wed', 'fri'], times: ['evening'] }, style: { approach: ['performance', 'training'] } }) },
  { id: 'd-sam', username: 'sam_k', firstName: 'Sam', active: 5, p: sp({ me: { age: '36-45' }, primary: G.pipe, about: { bio: 'Mixed sessions, a bit of everything. Here for the laughs and the laps.', city: 'Oakland', area: 'Jack London', languages: ['English'], pronouns: 'they/them' }, route: { comfy: 8 }, boulder: { comfy: 4 }, belay: { 'tr-belay': 'gym', 'lead-belay': 'gym' }, availability: { days: ['sat', 'sun'], times: ['flexible'] }, style: { approach: ['social'] } }) },
  { id: 'd-rosa', username: 'rosa_trad', firstName: 'Rosa', active: 9, p: sp({ me: { gender: 'female', age: '56+' }, primary: G.bridges, gyms: { secondary: [G.iron] }, about: { bio: 'Trad and multi-pitch at heart. Gym in the week to keep fit.', city: 'El Cerrito', area: '', languages: ['English', 'Spanish'], pronouns: 'she/her' }, route: { comfy: 11, lo: 9, hi: 13 }, belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym' }, availability: { days: ['tue', 'sat', 'sun'], times: ['morning', 'evening'] }, style: { approach: ['adventure', 'performance'] } }) },
  { id: 'd-theo', username: 'theo_v', firstName: 'Theo', active: 4, p: sp({ me: { gender: 'male', age: '46-55' }, primary: G.mvsf, about: { bio: 'Back after two years off. Rebuilding fingers, slowly.', city: 'San Francisco', area: 'Presidio', languages: ['English', 'German'], pronouns: '' }, boulder: { comfy: 4 }, availability: { days: ['mon', 'wed', 'sat'], times: ['morning'] }, style: { approach: ['training'] } }) },
  { id: 'd-lena', username: 'lena_b', firstName: 'Lena', active: 2, p: sp({ me: { gender: 'female', age: '26-35' }, primary: G.mosaic, gyms: { secondary: [G.iron] }, about: { bio: 'New to Berkeley, looking for people to climb with during lunch.', city: 'Berkeley', area: 'Downtown', languages: ['English', 'Swedish'], pronouns: 'she/her' }, boulder: { comfy: 3 }, route: { comfy: 5 }, belay: { 'tr-belay': 'self' }, availability: { days: ['mon', 'tue', 'wed', 'thu', 'fri'], times: ['afternoon'] }, style: { approach: ['social', 'project'] } }) },
  { id: 'd-dev', username: 'dev_dynos', firstName: 'Dev', active: 12, p: sp({ me: { gender: 'male', age: '46-55' }, primary: G.studio, about: { bio: 'South Bay. Board climbing and limestone trips.', city: 'San Jose', area: '', languages: ['English', 'Hindi'], pronouns: '' }, boulder: { comfy: 6 }, route: { comfy: 11, lo: 10, hi: 13 }, belay: { 'tr-belay': 'self', 'lead-belay': 'self' }, availability: { days: ['sat', 'sun'], times: ['morning'] }, style: { approach: ['performance', 'adventure'] } }) },
  { id: 'd-noor', username: 'noor_slab', firstName: 'Noor', active: 1, p: sp({ me: { gender: 'female', age: '36-45' }, primary: G.belmont, about: { bio: 'Peninsula top roper, likes slab and long rests.', city: 'Belmont', area: '', languages: ['English', 'Arabic'], pronouns: '' }, route: { comfy: 4 }, belay: { 'tr-belay': 'gym' }, availability: { days: ['sun'], times: ['afternoon'] }, style: { approach: ['social'] } }) },
];

interface State { mine: PartnerProfile | null; requests: Record<string, number | null>; invites: Invite[]; read: Record<string, string> }
const fresh = (): State => ({ mine: null, requests: {}, invites: [], read: {} });
const load = (): State => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return fresh(); } };
const save = (s: State) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

/** The demo Crew's relations and blocks (src/crew/demo.ts), so both screens agree. */
interface CrewDemo { me?: { id: string; username: string; firstName?: string | null } | null; rel?: Record<string, string>; blocked?: string[] }
const crewDemo = (): CrewDemo => { try { return JSON.parse(localStorage.getItem(CREW_KEY) ?? '{}'); } catch { return {}; } };

const wait = () => new Promise((r) => setTimeout(r, 150));
const hoursFromNow = (h: number) => new Date(Math.round((Date.now() + h * 36e5) / 18e5) * 18e5).toISOString();

/** What a viewer may see of a profile: sections set to 'everyone', plus 'crew' sections for friends. */
export function visibleTo(p: PartnerProfile, friend: boolean): Partial<PartnerProfile> {
  const ok = (s: keyof PartnerProfile['show']) => p.show[s] === 'everyone' || (friend && p.show[s] === 'crew');
  const out: Partial<PartnerProfile> = { listed: p.listed, availability: { ...p.availability }, show: p.show };
  if (ok('about')) out.about = p.about;
  if (ok('grades')) { out.route = p.route; out.boulder = p.boulder; }
  if (ok('belay')) out.belay = p.belay;
  if (ok('gyms')) { out.gyms = p.gyms; out.near = p.near; }
  if (!ok('availability')) out.availability = { days: [], times: [] };
  if (ok('style')) out.style = p.style;
  if (ok('log')) out.log = p.log;
  // Belay skills always travel with a profile, so partners can check them.
  if (!out.belay) out.belay = p.belay;
  if (!out.about) out.about = { bio: '', city: '', area: '', languages: [], pronouns: '' };
  return out;
}

export function demoPartners(): PartnerApi {
  let s = load();
  const commit = () => save(s);
  const me = () => crewDemo().me ?? { id: 'd-me', username: 'you', firstName: 'You' };
  const rel = (id: string): Climber['relation'] => {
    const r = crewDemo().rel?.[id];
    return r === 'friend' || r === 'incoming' || r === 'outgoing' ? r : 'none';
  };
  const blocked = (id: string) => (crewDemo().blocked ?? []).includes(id);
  // Sample: Kofi and Lena asked to connect, with intro lines, until you answer.
  const ASKED: Record<string, number> = { 'd-kofi': 2, 'd-lena': 4 };
  const asking = (id: string) => ASKED[id] != null && rel(id) === 'none' && !s.read['req-' + id] && !blocked(id);
  const toClimber = (x: (typeof SAMPLES)[number]): Climber => {
    const r = asking(x.id) ? 'incoming' : rel(x.id);
    const p = visibleTo(x.p, r === 'friend');
    const mine = s.mine?.near;
    return { id: x.id, username: x.username, firstName: x.firstName, p, relation: r, activeDays: x.active, sample: true, km: mine && p.near ? Math.round(distanceKm(mine, p.near)) : undefined, intro: asking(x.id) ? ASKED[x.id] : undefined };
  };
  const person = (id: string) => { const x = SAMPLES.find((y) => y.id === id); return x ? { id: x.id, username: x.username, firstName: x.firstName } : me(); };

  // A couple of incoming invites so Sessions isn't empty in the preview.
  if (!s.invites.length) {
    s.invites = [
      { id: 'iv1', from: person('d-priya'), to: me(), gym: { id: G.dog.id, name: G.dog.name }, at: hoursFromNow(26), durationMin: 150, discipline: 'in-boulder', note: 0, status: 'pending', replies: [], createdAt: new Date().toISOString() },
      { id: 'iv2', from: me(), to: person('d-jonah'), gym: { id: G.iron.id, name: G.iron.name }, at: hoursFromNow(72), durationMin: 120, discipline: 'in-lead', note: 3, status: 'accepted', replies: [{ by: 'd-jonah', code: 0, at: new Date().toISOString() }], createdAt: new Date().toISOString() },
      { id: 'iv3', from: person('d-priya'), to: me(), gym: { id: G.dog.id, name: G.dog.name }, at: hoursFromNow(-96), durationMin: 120, discipline: 'in-boulder', status: 'accepted', replies: [{ by: 'd-me', code: 0, at: hoursFromNow(-120) }, { by: 'd-priya', code: 5, at: hoursFromNow(-92) }], createdAt: hoursFromNow(-130) },
    ];
    commit();
  }

  return {
    mode: 'demo',
    async mine() { await wait(); return s.mine; },
    async save(p) { s.mine = p; commit(); },
    async find(q) {
      await wait();
      if (!s.mine?.adult) return { climbers: [], more: false };
      const list = SAMPLES.filter((x) => !blocked(x.id) && (rel(x.id) === 'friend' || fits(s.mine!, x.p))).map(toClimber).filter((c) => c.km == null || c.km <= q.maxKm).sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6));
      const page = list.slice(q.page * 20, q.page * 20 + 20);
      return { climbers: page, more: list.length > (q.page + 1) * 20 };
    },
    async climber(id) { await wait(); const x = SAMPLES.find((y) => y.id === id); return x && !blocked(id) ? toClimber(x) : null; },
    async request(id, intro) {
      await wait();
      if (rel(id) !== 'none') return; // no duplicate requests
      s.requests[id] = intro; commit(); // the demo Crew records the request itself (connect() in api.ts)
    },
    async requests() {
      await wait();
      return SAMPLES.filter((x) => asking(x.id) || (rel(x.id) === 'incoming' && !blocked(x.id))).map(toClimber).map((c) => ({ ...c, relation: 'incoming' as const }));
    },
    async invites() { await wait(); return s.invites.filter((i) => !blocked(i.from.id) && !blocked(i.to.id)).sort((a, b) => a.at.localeCompare(b.at)); },
    async invite(to, i) {
      if (rel(to) !== 'friend') throw new Error('You can invite people in your crew.');
      s.invites.push({ id: 'iv' + Date.now(), from: me(), to: person(to), ...i, status: 'pending', replies: [], createdAt: new Date().toISOString() });
      commit();
    },
    async answer(id, status) { s.invites = s.invites.map((i) => (i.id === id ? { ...i, status } : i)); commit(); },
    async reply(id, code) { s.invites = s.invites.map((i) => (i.id === id ? { ...i, replies: [...i.replies, { by: me().id, code, at: new Date().toISOString() }].slice(-30) } : i)); commit(); },
    async unread() { return s.invites.filter((i) => i.to.id === me().id && i.status === 'pending' && !s.read[i.id]).length; },
    async markRead(ids) { ids.forEach((id) => { s.read[id] = new Date().toISOString(); }); commit(); },
    saved: readSaved,
    setSaved: writeSaved,
  };
}
