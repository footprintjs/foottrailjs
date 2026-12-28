import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soon } from '../testing/index.ts';
import { reasonsOf } from './reasons.ts';

test('a sentence, or a list of them', () => {
  assert.deepEqual(reasonsOf('Choose an order'), ['Choose an order']);
  assert.deepEqual(reasonsOf(['Choose an order', { code: 7 }]), ['Choose an order', { code: 7 }]);
});

test('only `false` says that nothing stands in the way, alone and in a list', () => {
  assert.deepEqual([reasonsOf(false), reasonsOf([]), reasonsOf([false, 'Too much', false])], [[], [], ['Too much']]);
});

test('no answer at all, or anything else, is no answer, also in a list', () => {
  for (const wrong of [undefined, null, 0, 7, true, '', new Map()])
    for (const answer of [wrong, ['Too much', wrong]])
      assert.throws(() => reasonsOf(answer), /A rule answers with a sentence/, String(wrong));
});

test('nor is one that comes later, also in a list, and when it breaks, that does not end the program', async () => {
  const broken = async () => assert.fail('nobody hears of this');
  for (const later of [broken(), [broken()], ['Too much', false, broken(), broken()]])
    assert.throws(() => reasonsOf(later), /at once/);
  await soon();
});

test('a reason is plain data, and nobody can change it', () => {
  const reason = { code: 7 };
  const [kept] = reasonsOf([reason]) as [typeof reason];
  assert.ok(kept !== reason && Object.isFrozen(kept));
  assert.throws(() => reasonsOf([{ code: new Map() }]), TypeError);
});
