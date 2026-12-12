// Tests for Find partners matching. Run: node tools/test_partners.mjs (Node 23.6+ loads the .ts file directly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEIGHTS, filterCount, match, noFilters, passes, sortClimbers } from '../src/partners/match.ts';
import { BANDS, bandOf, blankProfile, fits, listProblems, sanitizeProfile } from '../src/partners/model.ts';

const gym = (id, lat = 37.8, lng = -122.27) => ({ id, name: id, city: 'Oakland', lat, lng });
const base = (o = {}) => ({
  v: 1, listed: true, adult: true, done: [],
  about: { bio: '', city: 'Oakland', area: '', languages: [], pronouns: '' },
  route: { comfy: 6 }, boulder: { comfy: 4 },
  belay: { 'lead-belay': 'self', 'tr-belay': 'gym' },
  gyms: { primary: gym('mission'), secondary: [] },
  near: { lat: 37.8, lng: -122.3 },
  availability: { days: ['tue', 'thu'], times: ['evening'] },
  style: { approach: ['social'] },
  show: {}, log: { share: {}, values: {} },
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

test('score stays low for opposite climbers', () => {
  const a = base();
  const b = base({
    route: { comfy: 20 }, boulder: { comfy: 12 },
    gyms: { primary: gym('far', 40, -100), secondary: [] },
    availability: { days: ['sun'], times: ['early'] },
    style: { approach: ['adventure'] },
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

test('only one kind of grade shared still scores', () => {
  const me = base({ boulder: {} });
  const m = match(me, base(), 0);
  assert.ok(m.parts.grades > 0.9);
  assert.equal(match(base({ route: {}, boulder: {} }), base(), 0).parts.grades, null);
});

test('distance beyond the default reach gives no place points', () => {
  const me = base({ gyms: { primary: gym('a'), secondary: [] } });
  const them = base({ gyms: { primary: gym('b'), secondary: [] } });
  assert.equal(match(me, them, 30).parts.place, 0);
  assert.ok(match(me, them, 3).parts.place > 0.5);
});

test('a shared secondary gym beats distance', () => {
  const me = base({ gyms: { primary: gym('a'), secondary: [gym('c')] } });
  const them = base({ gyms: { primary: gym('b'), secondary: [gym('c')] } });
  assert.equal(match(me, them, 20).parts.place, 0.85);
});

test('no shared time means no availability points', () => {
  const m = match(base(), base({ availability: { days: ['sat'], times: ['morning'] } }), 0);
  assert.equal(m.parts.availability, 0);
});

test('flexible times count as every time', () => {
  const m = match(base(), base({ availability: { days: ['tue'], times: ['flexible'] } }), 0);
  assert.ok(m.parts.availability > 0);
});

test('a shared climbing approach scores, a different one does not', () => {
  const same = match(base(), base(), 0);
  const diff = match(base(), base({ style: { approach: ['adventure'] } }), 0);
  assert.ok(same.parts.style > diff.parts.style);
  assert.ok(same.reasons.includes('Similar climbing approach'));
});

test('missing sections do not count against, but flag limited', () => {
  const thin = { listed: true, belay: {} };
  const m = match(base(), thin, undefined);
  assert.equal(m.limited, true);
  assert.equal(m.parts.availability, null);
  assert.ok(m.pct >= 0 && m.pct <= 100);
});

test('filters: distance, grades, days, times, gym, city', () => {
  const c = climber(base({ route: { comfy: 9 } }), { km: 8 });
  assert.equal(passes(c, noFilters()), true);
  assert.equal(passes(c, { ...noFilters(), maxKm: 5 }), false);
  assert.equal(passes(c, { ...noFilters(), maxKm: 25 }), true);
  assert.equal(passes(c, { ...noFilters(), routeLo: 8, routeHi: 10 }), true);
  assert.equal(passes(c, { ...noFilters(), routeLo: 10 }), false);
  assert.equal(passes(c, { ...noFilters(), days: ['tue'] }), true);
  assert.equal(passes(c, { ...noFilters(), days: ['sat'] }), false);
  assert.equal(passes(c, { ...noFilters(), times: ['morning'] }), false);
  assert.equal(passes(c, { ...noFilters(), gymId: 'mission' }), true);
  assert.equal(passes(c, { ...noFilters(), gymId: 'elsewhere' }), false);
  assert.equal(passes(c, { ...noFilters(), city: 'oak' }), true);
  assert.equal(passes(climber(base(), { km: undefined }), { ...noFilters(), maxKm: 25 }), false);
});

test('filterCount counts set filters only', () => {
  assert.equal(filterCount(noFilters()), 0);
  assert.equal(filterCount({ ...noFilters(), maxKm: 10, days: ['mon'], city: '' }), 2);
});

test('sorting: best match first, limited profiles sink, distance sort', () => {
  const me = base();
  const good = climber(base(), { id: 'good', km: 20 });
  const thin = climber({ listed: true, belay: {} }, { id: 'thin', km: 1 });
  const meh = climber(base({ route: { comfy: 11 }, availability: { days: ['sun'], times: ['early'] } }), { id: 'meh', km: 5 });
  const rows = [thin, meh, good].map((c) => ({ c, m: match(me, c.p, c.km) }));
  assert.deepEqual(sortClimbers(rows, 'match', me).map((x) => x.c.id)[0], 'good');
  assert.deepEqual(sortClimbers(rows, 'distance', me).map((x) => x.c.id), ['thin', 'meh', 'good']);
});

test('listing needs 18+, a city, a grade and a main gym', () => {
  const p = blankProfile();
  assert.equal(listProblems(p).length, 4);
  assert.deepEqual(listProblems({ ...base(), listed: false }), []);
});

test('an older saved profile keeps only the fields the app still uses', () => {
  const old = { ...base(), experience: { level: 'expert' }, disciplines: ['ice'], needs: ['lead-belay'], goals: { list: ['grades'], text: 'x' },
    belay: { 'lead-belay': 'gym', assisted: 'self' }, gyms: { primary: gym('a'), secondary: [gym('b')], willing: [gym('c')], crags: ['x'], radius: 10 },
    availability: { days: ['tue'], times: ['evening'], status: 'now', duration: '1h' }, style: { approach: ['social'], partner: ['patient'], session: ['warmup'] } };
  const clean = sanitizeProfile(old);
  for (const k of ['experience', 'disciplines', 'needs', 'goals', 'priority']) assert.equal(k in clean, false, k);
  assert.deepEqual(clean.belay, { 'lead-belay': 'gym' });
  assert.deepEqual(Object.keys(clean.gyms).sort(), ['primary', 'secondary']);
  assert.deepEqual(clean.availability, { days: ['tue'], times: ['evening'], weekend: [] });
  assert.deepEqual(clean.style, { approach: ['social'] });
});

test('gender and age have to fit both ways', () => {
  const anyone = { me: { gender: 'male', age: '18-25' }, want: { genders: [], ages: [] } };
  const picky = { me: { gender: 'female', age: '46-55' }, want: { genders: [], ages: ['46-55', '56+'] } };
  assert.equal(fits(picky, anyone), false);
  assert.equal(fits(anyone, picky), false);
  assert.equal(fits(picky, { me: { age: '56+' }, want: { genders: [], ages: [] } }), true);
  assert.equal(fits({ me: {}, want: { genders: ['female'], ages: [] } }, { me: {} }), false);
  assert.equal(fits(anyone, anyone), true);
});

test('weekend times are separate from weekday times', () => {
  const sat = climber(base({ availability: { days: ['tue', 'sat'], times: ['evening'], weekend: ['early'] } }));
  assert.equal(passes(sat, { ...noFilters(), weekend: ['early'] }), true);
  assert.equal(passes(sat, { ...noFilters(), weekend: ['evening'] }), false);
  assert.equal(passes(climber(base()), { ...noFilters(), weekend: ['early'] }), false);
});

test('grade ranges cover every grade once', () => {
  for (const [t, n] of [['route', 26], ['boulder', 13]]) {
    for (let i = 0; i < n; i++) assert.equal(BANDS[t].filter((b) => i >= b.lo && i <= b.hi).length, 1, t + i);
    for (const b of BANDS[t]) assert.equal(bandOf(t, b.at), b);
  }
});
