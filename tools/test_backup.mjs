// Tests for the automatic copies of the log. Run: node tools/test_backup.mjs (Node 23.6+ loads the .ts files directly).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// The app's imports have no file extension (Vite adds it): do the same here.
registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + '.ts', ctx); throw e; }
  },
});
const { logWentMissing, bestCopy } = await import('../src/lib/backup.ts');

const log = (...ids) => ({ climbs: ids.map((id) => ({ id })) });
const copy = (name, climbs, savedAt) => ({ name, climbs, savedAt, sessions: 1, safety: name.startsWith('before-') });

test('a new log after the old one vanished counts as missing', () => assert.equal(logWentMissing(log('a', 'b', 'c'), log('z')), true));
test('adding to the same log does not', () => assert.equal(logWentMissing(log('a', 'b'), log('a', 'b', 'c')), false));
test('deleting some climbs does not', () => assert.equal(logWentMissing(log('a', 'b', 'c'), log('b')), false));
test('two unrelated logs of one climb do not push older copies out', () => assert.equal(logWentMissing(log('a'), log('z')), false));
test('an empty copy is never missing', () => assert.equal(logWentMissing(log(), log('z')), false));

test('no copies, nothing to offer', () => assert.equal(bestCopy([]), null));
test('the fullest copy is offered, not a newer near-empty one', () => {
  assert.equal(bestCopy([copy('day-2026-12-18.json', 1, '2026-12-18T10:00:00Z'), copy('before-2026-12-18T09-00-00-000Z.json', 40, '2026-12-18T09:00:00Z')]).climbs, 40);
});
test('of two equal copies the newest is offered', () => {
  assert.equal(bestCopy([copy('day-2026-12-17.json', 5, '2026-12-17T10:00:00Z'), copy('day-2026-12-18.json', 5, '2026-12-18T10:00:00Z')]).name, 'day-2026-12-18.json');
});
