// Tests for what the Lock Screen, the widget and the two inboxes get from the log. Run: node tools/test_live.mjs (Node 23.6+).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's imports have no file extension (Vite adds it). The store is React (TSX), which these functions don't need.
const STORE = 'data:text/javascript,export const useStore = () => { throw new Error("no store in tests"); };';
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.endsWith('/store/Store')) return { url: STORE, shortCircuit: true };
    try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + '.ts', ctx); throw e; }
  },
});
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)), removeItem: (k) => void mem.delete(k) };

const { liveState, widgetState } = await import('../src/lib/live.ts');
const { saveInbox, inboxRendered } = await import('../src/lib/watch.ts');
const { createEmptyData } = await import('../src/data/demo.ts');

const NOW = new Date(2026, 11, 30, 18, 0, 0); // Wednesday 30 Dec, local time
const item = (id, o = {}) => ({ id, kind: 'climb', type: 'boulder', grade: 'V4', outcome: 'flash', attempts: 1, at: NOW.toISOString(), ...o });
const fresh = () => { const d = createEmptyData(''); return { ...d, settings: { ...d.settings, currentGymId: 'g1' } }; };
const store = () => { let next = null; return { replace: (d) => { next = d; }, get data() { return next; } }; };

test('two inboxes read before the screen redraws keep both climbs', () => {
  mem.clear(); inboxRendered();
  const d = fresh(), s = store();
  assert.deepEqual(saveInbox(d, [item('w-1')], s.replace, NOW), ['w-1']); // the watch
  assert.deepEqual(saveInbox(d, [item('q-1', { grade: 'V5' })], s.replace, NOW), ['q-1']); // Siri, still on the old data
  assert.deepEqual(s.data.climbs.map((c) => c.grade), ['V4', 'V5']);
  assert.equal(s.data.sessions.length, 1);
});

test('after a redraw the screen data is used, so an undo is not brought back', () => {
  mem.clear(); inboxRendered();
  const d = fresh(), s = store();
  saveInbox(d, [item('q-2')], s.replace, NOW);
  inboxRendered();
  saveInbox(d, [item('q-3', { grade: 'V2' })], s.replace, NOW);
  assert.deepEqual(s.data.climbs.map((c) => c.grade), ['V2']);
});

test('a quick log waits while there is no gym, and is not saved twice', () => {
  mem.clear(); inboxRendered();
  const s = store();
  assert.deepEqual(saveInbox(createEmptyData(''), [item('q-4')], s.replace, NOW), []);
  assert.equal(s.data, null);
  const d = fresh();
  saveInbox(d, [item('q-5')], s.replace, NOW);
  const once = s.data;
  inboxRendered();
  assert.deepEqual(saveInbox(once, [item('q-5')], s.replace, NOW), ['q-5']);
  assert.equal(once.climbs.length, 1);
  assert.equal(s.data, once);
});

test('the Lock Screen gets the running session, the widget the week', () => {
  mem.clear(); inboxRendered();
  const s = store();
  assert.equal(liveState(fresh(), 'Gym'), null);
  saveInbox(fresh(), [item('q-6'), item('q-7', { grade: 'V6', outcome: 'project', attempts: 3 })], s.replace, NOW);
  const live = liveState(s.data, 'The Wall');
  assert.equal(live.gym, 'The Wall');
  assert.equal(live.climbs, 2);
  assert.equal(live.sends, 1);
  assert.equal(live.top, 'V4');
  assert.deepEqual(live.last, { type: 'boulder', grade: 'V6', outcome: 'project', attempts: 3, label: live.last.label });
  assert.match(live.last.label, /^V6 /);
  const w = widgetState(s.data, NOW);
  assert.equal(w.weekClimbs, 2);
  assert.equal(w.weekSessions, 1);
  assert.equal(w.topBoulder, 'V4');
  assert.equal(w.hasGym, true);
  assert.equal(w.weekStart, new Date(2026, 11, 28).getTime());
  assert.equal(w.monthEnd, new Date(2027, 0, 1).getTime());
  assert.equal(w.boulderLabels.length, w.boulderGrades.length);
  assert.equal(w.routeLabels.length, w.routeGrades.length);
});

test('the widget gets every field its Swift struct reads', async () => {
  const { readFileSync } = await import('node:fs');
  const swift = readFileSync(new URL('../ios/App/App/Shared.swift', import.meta.url), 'utf8');
  const fields = (name) => [...swift.split('struct ' + name)[1].split(/\n\s*(?:\/\/\/.*\n\s*)?func |\n}/)[0].matchAll(/^\s+var (\w+):/gm)].map((m) => m[1]);
  assert.deepEqual(Object.keys(widgetState(fresh(), NOW)).sort(), fields('Snapshot').sort());
  const s = store();
  mem.clear(); inboxRendered();
  saveInbox(fresh(), [item('q-8')], s.replace, NOW);
  assert.deepEqual(Object.keys(liveState(s.data, 'x').last).sort(), fields('LastClimb').sort());
});
