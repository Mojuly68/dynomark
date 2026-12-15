// Tests for the goals suggested from the log. Run: node tools/test_goals.mjs (Node 23.6+ loads the .ts files directly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's imports have no file extension (Vite adds it): do the same here.
registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + '.ts', ctx); throw e; }
  },
});
const { suggestGoals, goalView } = await import('../src/lib/goals.ts');
const { gradesFor, gradeLabel } = await import('../src/lib/grades.ts');

const NOW = new Date('2026-12-15T12:00:00Z');
const ago = (days) => new Date(NOW.getTime() - days * 86400000).toISOString();
const climb = (type, gradeIdx, days, o = {}) => ({ id: 'c' + Math.random(), type, gradeIdx, outcome: 'send', at: ago(days), attempts: 1, ...o });
const session = (days) => ({ id: 's' + days, gymId: 'g', startedAt: ago(days) });
const project = (id, highs, o = {}) => ({ id, gymId: 'g', type: 'boulder', name: 'Project ' + id, grade: 'V6', gradeIdx: 6, startedAt: ago(30), status: 'active', attempts: highs.map((h, i) => ({ id: id + i, date: ago(10 - i), tries: 3, highPoint: h })), videos: [], ...o });
const data = (o = {}) => ({ climbs: [], sessions: [], projects: [], goals: [], ...o });
const sessions = (n) => Array.from({ length: n }, (_, i) => session(1 + (i * 55) / n));
const keys = (d) => suggestGoals(d, NOW).map((i) => i.key);

test('an empty log suggests nothing', () => {
  assert.deepEqual(suggestGoals(data(), NOW), []);
});

test('the next grade, the usual week and the closest project, in that order', () => {
  const d = data({
    climbs: [climb('boulder', 6, 20), climb('boulder', 4, 5), climb('boulder', 5, 2), climb('route', 9, 12)],
    sessions: sessions(15),
    projects: [project('a', [40, 60]), project('b', [80]), project('c', [])],
  });
  const ideas = suggestGoals(d, NOW);
  assert.deepEqual(ideas.map((i) => i.key), ['grade-boulder', 'weekly', 'project-b']);
  assert.deepEqual(ideas[0].goal, { kind: 'grade', type: 'boulder', idx: 7 });
  assert.equal(ideas[0].title, 'Send ' + gradeLabel('boulder', 7));
  assert.match(ideas[0].why, new RegExp(gradeLabel('boulder', 6) + '$'));
  assert.deepEqual(ideas[1].goal, { kind: 'weekly', target: 2 });
  assert.match(ideas[1].why, /1\.9 a week/);
  assert.equal(ideas[2].goal.projectId, 'b');
  assert.match(ideas[2].why, /80%/);
});

test('ideas have no date and are not reached the moment they are added', () => {
  const d = data({ climbs: [climb('boulder', 6, 20)], sessions: sessions(16), projects: [project('a', [90])] });
  for (const i of suggestGoals(d, NOW)) {
    assert.equal(i.goal.by, undefined);
    assert.equal(goalView({ ...i.goal, id: 'x', createdAt: NOW.toISOString() }, d, NOW).reached, false);
  }
});

test('routes come first for a climber who mostly climbs routes', () => {
  const d = data({ climbs: [climb('route', 9, 3), climb('route', 10, 4), climb('boulder', 3, 5)] });
  assert.deepEqual(keys(d), ['grade-route', 'grade-boulder']);
});

test('old sends, warm-ups and unsent projects do not set the next grade', () => {
  const d = data({ climbs: [climb('boulder', 9, 400), climb('boulder', 8, 3, { warmup: true }), climb('boulder', 7, 3, { outcome: 'project' }), climb('boulder', 4, 3)] });
  assert.equal(suggestGoals(d, NOW)[0].goal.idx, 5);
});

test('no grade idea at the top of the scale', () => {
  const top = gradesFor('boulder').length - 1;
  assert.deepEqual(keys(data({ climbs: [climb('boulder', top, 3)] })), []);
});

test('sessions a week follows the last 8 weeks and stays between 1 and 5', () => {
  const target = (n) => suggestGoals(data({ sessions: sessions(n) }), NOW).find((i) => i.key === 'weekly')?.goal.target;
  assert.equal(target(1), 1);
  assert.equal(target(16), 2);
  assert.equal(target(17), 3);
  assert.equal(target(60), 5);
  assert.equal(suggestGoals(data({ sessions: [session(70)] }), NOW).length, 0);
});

test('an active goal is not suggested again', () => {
  const goal = (o) => ({ id: 'g' + Math.random(), createdAt: ago(1), ...o });
  const d = data({
    climbs: [climb('boulder', 6, 20), climb('boulder', 5, 2), climb('route', 9, 12)],
    sessions: sessions(15),
    projects: [project('a', [40]), project('b', [80])],
    goals: [goal({ kind: 'grade', type: 'boulder', idx: 7 }), goal({ kind: 'weekly', target: 2 }), goal({ kind: 'project', projectId: 'b' })],
  });
  assert.deepEqual(keys(d), ['grade-route', 'project-a']);
  // A reached goal no longer blocks the next idea of its kind.
  d.goals[0].doneAt = ago(0);
  assert.deepEqual(keys(d), ['grade-boulder', 'project-a', 'grade-route']);
});

test('sent and shelved projects are left out', () => {
  const d = data({ projects: [project('a', [100], { status: 'sent' }), project('b', [70], { status: 'abandoned' })] });
  assert.deepEqual(keys(d), []);
});

test('a project with no tries says so', () => {
  assert.match(suggestGoals(data({ projects: [project('a', [])] }), NOW)[0].why, /no tries/);
});
