// Demo partners for the web preview: sample climbers around the San Francisco Bay, stored on this device only.
// Every card and profile says "Sample climber". Store builds never load this file.
import { blankProfile, distanceKm, type Climber, type GymRef, type Invite, type PartnerProfile } from './model';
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
    ...b, ...x, listed: true, adult: true, done: [0, 1, 2, 3, 4, 5, 6, 7],
    about: { ...b.about, ...x.about },
    experience: { ...b.experience, ...x.experience },
    gyms: { ...b.gyms, ...x.gyms, primary: x.primary },
    near: at(x.primary),
    availability: { ...b.availability, ...x.availability },
    goals: { ...b.goals, ...x.goals },
    style: { ...b.style, ...x.style },
    log: x.log ?? b.log,
  } as PartnerProfile;
}

const SAMPLES: { id: string; username: string; firstName: string; active: number; p: PartnerProfile }[] = [
  { id: 'd-priya', username: 'priya_sends', firstName: 'Priya', active: 0, p: sp({ primary: G.dog, about: { bio: 'Mostly bouldering after work. Always happy to share beta on the overhang.', city: 'San Francisco', area: 'Potrero Hill', languages: ['English', 'Hindi'], pronouns: 'she/her' }, experience: { years: 5, level: 'advanced', boulder: 'advanced', route: 'intermediate', rope: ['toprope'] }, boulder: { comfy: 5, top: 6, flash: 4, project: 7 }, route: { comfy: 7 }, disciplines: ['in-boulder', 'out-boulder'], where: 'both', belay: { 'tr-belay': 'gym' }, availability: { days: ['tue', 'thu', 'sat'], times: ['evening', 'morning'], duration: '2-3h', frequency: '3', status: 'regular' }, goals: { list: ['grades', 'project', 'partners'], text: 'Working toward my first V7.' }, style: { approach: ['project', 'social'], partner: ['similar', 'motivating'], session: ['warmup', 'share-beta', 'project-together'] }, log: { share: { topBoulder: true, perWeek: true }, values: { topBoulder: 6, perWeek: 2.6 } } }) },
  { id: 'd-alex', username: 'alex_lead', firstName: 'Alex', active: 1, p: sp({ primary: G.iron, gyms: { secondary: [G.pipe], willing: [G.mosaic], crags: ['Castle Rock'], radius: 25 }, about: { bio: 'Sport and lead, some trad. Looking for a steady lead belayer for weekday evenings.', city: 'Berkeley', area: '', languages: ['English'], pronouns: '' }, experience: { years: 6, level: 'advanced', route: 'advanced', boulder: 'intermediate', outdoor: 'intermediate', rope: ['sport', 'lead', 'trad', 'toprope'] }, route: { comfy: 10, redpoint: 12, onsight: 9, flash: 10, lo: 7, hi: 13 }, boulder: { comfy: 5 }, disciplines: ['in-lead', 'in-sport', 'out-sport', 'trad', 'in-boulder'], where: 'both', belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym', assisted: 'self', 'outdoor-belay': 'self' }, needs: ['lead-belay'], availability: { days: ['mon', 'wed', 'thu'], times: ['evening'], duration: '2-3h', frequency: '3', status: 'regular' }, goals: { list: ['lead', 'onsight', 'partners'], text: '' }, style: { approach: ['performance', 'training'], partner: ['similar', 'quiet'], session: ['warmup', 'no-beta', 'minimal-downtime'] } }) },
  { id: 'd-jonah', username: 'jonah_m', firstName: 'Jonah', active: 2, p: sp({ primary: G.iron, about: { bio: 'Strong-ish boulderer, slowly learning to lead. Patient with newer climbers.', city: 'Berkeley', area: 'Elmwood', languages: ['English', 'Spanish'], pronouns: 'he/him' }, experience: { years: 8, level: 'expert', boulder: 'expert', route: 'intermediate', rope: ['toprope', 'lead'] }, boulder: { comfy: 7, top: 9, flash: 6 }, route: { comfy: 9, redpoint: 10 }, disciplines: ['in-boulder', 'in-lead', 'out-boulder'], belay: { 'tr-belay': 'gym', 'lead-belay': 'self' }, openness: ['beginners-ok'], availability: { days: ['mon', 'tue', 'wed', 'thu', 'fri'], times: ['early', 'evening'], duration: '1-2h', frequency: '4+', status: 'week' }, goals: { list: ['lead', 'fingers'], text: '' }, style: { approach: ['training', 'technique'], partner: ['patient', 'easygoing'], session: ['structured', 'warmup'] } }) },
  { id: 'd-ana', username: 'ana_onsight', firstName: 'Ana', active: 0, p: sp({ primary: G.mc, about: { bio: 'Rope climber, love long endurance routes. Weekends I try to get outside.', city: 'San Francisco', area: 'Mission', languages: ['English', 'Portuguese'], pronouns: 'she/they' }, experience: { years: 4, level: 'intermediate', route: 'intermediate', outdoor: 'beginner', rope: ['sport', 'lead', 'toprope'] }, route: { comfy: 8, redpoint: 10, onsight: 7 }, disciplines: ['in-lead', 'in-toprope', 'out-sport'], where: 'both', belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym' }, availability: { days: ['sat', 'sun', 'wed'], times: ['morning', 'afternoon'], duration: '3h+', frequency: '2', status: 'now' }, goals: { list: ['endurance', 'outdoor', 'partners'], text: 'First outdoor lead this spring.' }, style: { approach: ['adventure', 'social'], partner: ['similar', 'social'], session: ['warmup', 'breaks'] } }) },
  { id: 'd-kofi', username: 'kofi_climbs', firstName: 'Kofi', active: 3, p: sp({ primary: G.pipe, gyms: { secondary: [G.gw], willing: [], crags: [], radius: 10 }, about: { bio: 'Climbing for a year. Top rope mostly, learning to lead belay.', city: 'Oakland', area: '', languages: ['English', 'French'], pronouns: 'he/him' }, experience: { years: 1, level: 'beginner', route: 'beginner', boulder: 'beginner', rope: ['toprope'] }, route: { comfy: 3, redpoint: 5 }, boulder: { comfy: 2, top: 3 }, disciplines: ['in-toprope', 'in-boulder'], where: 'indoor', belay: { 'tr-belay': 'gym', assisted: 'self' }, availability: { days: ['tue', 'thu', 'sun'], times: ['evening', 'afternoon'], duration: '1-2h', frequency: '2', status: 'regular' }, goals: { list: ['technique', 'lead', 'partners'], text: '' }, style: { approach: ['social', 'technique'], partner: ['patient', 'stronger'], session: ['share-beta', 'breaks'] } }) },
  { id: 'd-mei', username: 'mei_crimps', firstName: 'Mei', active: 1, p: sp({ primary: G.dog, gyms: { secondary: [G.mc], willing: [], crags: [], radius: 10 }, about: { bio: 'Comp-style boulders and board sessions. Quiet sessions, lots of tries.', city: 'San Francisco', area: '', languages: ['English', 'Mandarin'], pronouns: '' }, experience: { years: 3, level: 'advanced', boulder: 'advanced', rope: [] }, boulder: { comfy: 6, top: 7, flash: 5, project: 8 }, disciplines: ['in-boulder', 'comp'], where: 'indoor', availability: { days: ['mon', 'wed', 'fri'], times: ['evening'], duration: '2-3h', frequency: '3', status: 'week' }, goals: { list: ['comp', 'fingers', 'grades'], text: '' }, style: { approach: ['competitive', 'training'], partner: ['quiet', 'motivating'], session: ['no-beta', 'minimal-downtime'] } }) },
  { id: 'd-sam', username: 'sam_k', firstName: 'Sam', active: 5, p: sp({ primary: G.pipe, about: { bio: 'Mixed sessions, a bit of everything. Here for the laughs and the laps.', city: 'Oakland', area: 'Jack London', languages: ['English'], pronouns: 'they/them' }, experience: { years: 3, level: 'intermediate', route: 'intermediate', boulder: 'intermediate', rope: ['lead', 'toprope'] }, route: { comfy: 8, redpoint: 10 }, boulder: { comfy: 4, top: 4 }, disciplines: ['in-lead', 'in-toprope', 'in-boulder'], belay: { 'tr-belay': 'gym', 'lead-belay': 'gym' }, openness: ['beginners-ok'], availability: { days: ['sat', 'sun'], times: ['flexible'], duration: '2-3h', frequency: 'flexible', status: 'occasional' }, goals: { list: ['partners', 'new-gyms'], text: '' }, style: { approach: ['social'], partner: ['easygoing', 'social'], session: ['warmup', 'share-beta', 'breaks'] } }) },
  { id: 'd-rosa', username: 'rosa_trad', firstName: 'Rosa', active: 9, p: sp({ primary: G.bridges, gyms: { secondary: [], willing: [G.iron], crags: ['Pinnacles', 'Yosemite Valley'], radius: 50 }, about: { bio: 'Trad and multi-pitch at heart. Gym in the week to keep fit.', city: 'El Cerrito', area: '', languages: ['English', 'Spanish'], pronouns: 'she/her' }, experience: { years: 12, level: 'expert', route: 'expert', outdoor: 'expert', rope: ['trad', 'sport', 'lead'] }, route: { comfy: 11, redpoint: 14, onsight: 10 }, disciplines: ['trad', 'multipitch', 'crack', 'in-lead', 'out-sport'], where: 'both', belay: { 'tr-belay': 'gym', 'lead-belay': 'gym', 'lead-climb': 'gym', 'outdoor-belay': 'self', 'multipitch-belay': 'self', 'trad-gear': 'self', 'first-aid': 'self' }, needs: ['lead-belay'], openness: ['prefer-experienced'], availability: { days: ['tue', 'sat', 'sun'], times: ['morning', 'evening'], duration: '3h+', frequency: '2', status: 'regular' }, goals: { list: ['onsight', 'partners'], text: '' }, style: { approach: ['adventure', 'performance'], partner: ['similar', 'quiet'], session: ['minimal-downtime'] } }) },
  { id: 'd-theo', username: 'theo_v', firstName: 'Theo', active: 4, p: sp({ primary: G.mvsf, about: { bio: 'Back after two years off. Rebuilding fingers, slowly.', city: 'San Francisco', area: 'Presidio', languages: ['English', 'German'], pronouns: '' }, experience: { years: 7, level: 'intermediate', boulder: 'intermediate', rope: [] }, boulder: { comfy: 4, top: 7 }, disciplines: ['in-boulder'], where: 'indoor', availability: { days: ['mon', 'wed', 'sat'], times: ['morning'], duration: '1-2h', frequency: '2', status: 'week' }, goals: { list: ['comeback', 'fingers'], text: '' }, style: { approach: ['training'], partner: ['patient'], session: ['structured', 'breaks'] } }) },
  { id: 'd-lena', username: 'lena_b', firstName: 'Lena', active: 2, p: sp({ primary: G.mosaic, gyms: { secondary: [G.iron], willing: [], crags: [], radius: 10 }, about: { bio: 'New to Berkeley, looking for people to climb with during lunch.', city: 'Berkeley', area: 'Downtown', languages: ['English', 'Swedish'], pronouns: 'she/her' }, experience: { years: 2, level: 'intermediate', boulder: 'intermediate', rope: ['toprope'] }, boulder: { comfy: 3, top: 4 }, route: { comfy: 5 }, disciplines: ['in-boulder', 'in-toprope'], availability: { days: ['mon', 'tue', 'wed', 'thu', 'fri'], times: ['afternoon'], duration: '1h', frequency: '3', status: 'now' }, goals: { list: ['partners', 'technique', 'new-gyms'], text: '' }, style: { approach: ['social', 'technique'], partner: ['similar', 'easygoing'], session: ['share-beta', 'warmup'] } }) },
  { id: 'd-dev', username: 'dev_dynos', firstName: 'Dev', active: 12, p: sp({ primary: G.studio, about: { bio: 'South Bay. Board climbing and limestone trips.', city: 'San Jose', area: '', languages: ['English', 'Hindi'], pronouns: '' }, experience: { years: 5, level: 'advanced', boulder: 'advanced', route: 'advanced', rope: ['sport', 'lead'] }, boulder: { comfy: 6, top: 8 }, route: { comfy: 11, redpoint: 13 }, disciplines: ['in-boulder', 'in-lead', 'out-sport'], belay: { 'tr-belay': 'self', 'lead-belay': 'self' }, availability: { days: ['sat', 'sun'], times: ['morning'], duration: '3h+', frequency: '2', status: 'occasional' }, goals: { list: ['grades', 'outdoor'], text: '' }, style: { approach: ['performance', 'adventure'], partner: ['stronger', 'motivating'], session: ['project-together'] } }) },
  { id: 'd-noor', username: 'noor_slab', firstName: 'Noor', active: 1, p: sp({ primary: G.belmont, about: { bio: 'Peninsula top roper, likes slab and long rests.', city: 'Belmont', area: '', languages: ['English', 'Arabic'], pronouns: '' }, experience: { years: 2, level: 'beginner', route: 'beginner', rope: ['toprope'] }, route: { comfy: 4, redpoint: 6 }, disciplines: ['in-toprope'], belay: { 'tr-belay': 'gym' }, availability: { days: ['sun'], times: ['afternoon'], duration: '2-3h', frequency: '1', status: 'regular' }, goals: { list: ['technique', 'partners'], text: '' }, style: { approach: ['social'], partner: ['patient', 'social'], session: ['breaks'] } }) },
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
  const out: Partial<PartnerProfile> = { listed: p.listed, disciplines: p.disciplines, where: p.where, needs: p.needs, availability: { ...p.availability }, show: p.show };
  if (ok('about')) out.about = p.about;
  if (ok('grades')) { out.route = p.route; out.boulder = p.boulder; }
  if (ok('experience')) { out.experience = p.experience; out.openness = p.openness; }
  if (ok('belay')) out.belay = p.belay;
  if (ok('gyms')) { out.gyms = p.gyms; out.near = p.near; }
  if (!ok('availability')) out.availability = { days: [], times: [], status: p.availability.status };
  if (ok('goals')) out.goals = p.goals;
  if (ok('style')) out.style = p.style;
  if (ok('log')) out.log = p.log;
  // Hard requirements and belay are always checked on the server, so they stay in even when not displayed.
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
      const list = SAMPLES.filter((x) => !blocked(x.id)).map(toClimber).filter((c) => c.km == null || c.km <= q.maxKm).sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6));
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
