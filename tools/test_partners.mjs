// Tests for Find partners matching. Run: node tools/test_partners.mjs (Node 23.6+ loads the .ts file directly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEIGHTS, filterCount, match, noFilters, passes, sortClimbers, unmet } from '../src/partners/match.ts';

const gym = (id, lat = 37.8, lng = -122.27) => ({ id, name: id, city: 'Oakland', lat, lng });
const base = (o = {}) => ({
  v: 1, listed: true, adult: true, done: [],
  about: { bio: '', city: 'Oakland', area: '', languages: [], pronouns: '' },
  experience: { rope: [], level: 'intermediate', years: 3 },
  route: { comfy: 6 }, boulder: { comfy: 4 },
  disciplines: ['in-boulder', 'in-lead'], belay: { 'lead-belay': 'self', 'tr-belay': 'gym' }, needs: [], openness: [],
  gyms: { primary: gym('mission'), secondary: [], willing: [], crags: [], radius: 25 },
  near: { lat: 37.8, lng: -122.3 },
  availability: { days: ['tue', 'thu'], times: ['evening'], status: 'regular' },
  goals: { list: ['grades', 'endurance'], text: '' },
  style: { approach: ['social'], partner: ['similar'], session: ['warmup'] },
  priority: {}, show: {}, log: { share: {}, values: {} },
  ...o,
});
const climber = (p, o = {}) => ({ id: 'x', username: 'x', p, relation: 'none', ...o });

test('weights add up to 100', () => {
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100);
});

test('the same climber twice is a 100% match with reasons', () => {
  const m = match(base(), base(), 0);
  assert.equal(m.pct, 100);
  assert.equal(m.limited, false);
  assert.ok(m.reasons.includes('Same gym: mission'));
  assert.ok(m.reasons.length <= 5);
});

test('score stays between 0 and 100 for opposite climbers', () => {
  const a = base();
  const b = base({
    route: { comfy: 20 }, boulder: { comfy: 12 }, disciplines: ['ice'], experience: { rope: [], level: 'expert', years: 30 },
    gyms: { primary: gym('far', 40, -100), secondary: [], willing: [], crags: [], radius: 5 },
    availability: { days: ['sun'], times: ['early'], status: 'occasional' }, goals: { list: ['comp'], text: '' },
    style: { approach: ['competitive'], partner: ['quiet'], session: ['minimal-downtime'] },
  });
  const m = match(a, b, 2000);
  assert.ok(m.pct >= 0 && m.pct <= 15, 'got ' + m.pct);
});

test('closer grades score higher', () => {
  const me = base();
  const near = match(me, base({ route: { comfy: 7 }, boulder: { comfy: 5 } }), 0);
  const far = match(me, base({ route: { comfy: 10 }, boulder: { comfy: 7 } }), 0);
  assert.ok(near.parts.grades > far.parts.grades);
});

test('a grade inside my preferred range gets a bonus', () => {
  const plain = match(base(), base({ route: { comfy: 8 } }), 0).parts.grades;
  const ranged = match(base({ route: { comfy: 6, lo: 7, hi: 9 } }), base({ route: { comfy: 8 } }), 0).parts.grades;
  assert.ok(ranged > plain);
});

test('distance outside the smaller radius gives no place points', () => {
  const me = base({ gyms: { primary: gym('a'), secondary: [], willing: [], crags: [], radius: 10 } });
  const them = base({ gyms: { primary: gym('b'), secondary: [], willing: [], crags: [], radius: 50 } });
  assert.equal(match(me, them, 12).parts.place, 0);
  assert.ok(match(me, them, 3).parts.place > 0.5);
});

test('a shared secondary gym beats distance', () => {
  const me = base({ gyms: { primary: gym('a'), secondary: [gym('c')], willing: [], crags: [], radius: 25 } });
  const them = base({ gyms: { primary: gym('b'), secondary: [gym('c')], willing: [], crags: [], radius: 25 } });
  assert.equal(match(me, them, 20).parts.place, 0.85);
});

test('no shared time means no availability points', () => {
  const m = match(base(), base({ availability: { days: ['sat'], times: ['morning'], status: 'regular' } }), 0);
  assert.equal(m.parts.availability, 0);
});

test('flexible times count as every time', () => {
  const m = match(base(), base({ availability: { days: ['tue'], times: ['flexible'], status: 'regular' } }), 0);
  assert.ok(m.parts.availability > 0);
});

test('missing sections do not count against, but flag limited', () => {
  const thin = { listed: true, disciplines: ['in-boulder'], needs: [], belay: {} };
  const m = match(base(), thin, undefined);
  assert.equal(m.limited, true);
  assert.equal(m.parts.availability, null);
  assert.ok(m.pct >= 0 && m.pct <= 100);
});

test('my priorities change the score', () => {
  const them = base({ availability: { days: ['sat'], times: ['morning'], status: 'regular' } });
  const normal = match(base(), them, 0).pct;
  const schedFirst = match(base({ priority: { availability: 2 } }), them, 0).pct;
  assert.ok(schedFirst < normal);
});

test('clashing beta preferences count against style', () => {
  const a = base({ style: { approach: ['social'], partner: [], session: ['no-beta'] } });
  const ok = match(a, base({ style: { approach: ['social'], partner: [], session: ['no-beta'] } }), 0).parts.style;
  const clash = match(a, base({ style: { approach: ['social'], partner: [], session: ['share-beta'] } }), 0).parts.style;
  assert.ok(clash < ok);
});

test('hard belay requirements: both ways, never part of the score', () => {
  const needsLead = base({ needs: ['lead-belay'] });
  const noLead = base({ belay: { 'tr-belay': 'self' } });
  assert.match(unmet(needsLead, noLead), /haven’t listed lead belay/); // I need it, they don't have it
  assert.match(unmet(noLead, needsLead), /looking for lead belay/); // they need it, I don't have it
  assert.equal(unmet(base(), needsLead), null); // I have lead belay
  assert.equal(match(needsLead, noLead, 0).pct, match(base(), noLead, 0).pct); // the score ignores needs
});

test('gym-checked requirement needs a gym check, not a self claim', () => {
  assert.ok(unmet(base({ needs: ['certified'] }), base({ belay: { 'lead-belay': 'self' } })));
  assert.equal(unmet(base({ needs: ['certified'] }), base({ belay: { 'lead-belay': 'gym' } })), null);
});

test('filters: needs, distance, discipline, not looking', () => {
  const me = base();
  const c = climber(base({ belay: { 'tr-belay': 'self' } }), { km: 8 });
  assert.equal(passes(c, noFilters(), me), true);
  assert.equal(passes(c, { ...noFilters(), needs: ['lead-belay'] }, me), false);
  assert.equal(passes(c, { ...noFilters(), maxKm: 5 }, me), false);
  assert.equal(passes(c, { ...noFilters(), disciplines: ['trad'] }, me), false);
  assert.equal(passes(climber(base({ availability: { days: [], times: [], status: 'not-looking' } })), noFilters(), me), false);
  assert.equal(passes(climber(base(), { km: undefined }), { ...noFilters(), maxKm: 25 }, me), false);
});

test('filters: grade range and partner type', () => {
  const me = base();
  const c = climber(base({ route: { comfy: 9 }, openness: ['beginners-ok'], experience: { rope: [], level: 'advanced', years: 6 } }));
  assert.equal(passes(c, { ...noFilters(), routeLo: 8, routeHi: 10 }, me), true);
  assert.equal(passes(c, { ...noFilters(), routeLo: 10 }, me), false);
  assert.equal(passes(c, { ...noFilters(), type: 'stronger' }, me), true);
  assert.equal(passes(c, { ...noFilters(), type: 'similar' }, me), false);
  assert.equal(passes(c, { ...noFilters(), type: 'beginner-friendly' }, me), true);
});

test('filterCount counts set filters only', () => {
  assert.equal(filterCount(noFilters()), 0);
  assert.equal(filterCount({ ...noFilters(), maxKm: 10, days: ['mon'], city: '' }), 2);
});

test('sorting: best match first, limited profiles sink, distance sort', () => {
  const me = base();
  const good = climber(base(), { id: 'good', km: 20 });
  const thin = climber({ listed: true, disciplines: ['in-boulder'], needs: [], belay: {} }, { id: 'thin', km: 1 });
  const meh = climber(base({ route: { comfy: 11 }, availability: { days: ['sun'], times: ['early'], status: 'regular' } }), { id: 'meh', km: 5 });
  const rows = [thin, meh, good].map((c) => ({ c, m: match(me, c.p, c.km) }));
  assert.deepEqual(sortClimbers(rows, 'match', me).map((x) => x.c.id)[0], 'good');
  assert.deepEqual(sortClimbers(rows, 'distance', me).map((x) => x.c.id), ['thin', 'meh', 'good']);
});
