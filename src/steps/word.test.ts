import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spokenOf } from './word.ts';

test('what the app says is ready for the record, and each name that it says has changed', () => {
  const { changes, unseen, word } = spokenOf({ ended: 'done' }, { order: 'A', sent: undefined }, new Set(['answer']));
  assert.deepEqual([changes, unseen], [{ order: 'A', sent: undefined }, []]);
  assert.deepEqual(word, { ended: 'done', changed: ['order', 'sent'], reads: ['answer'] });
  assert.ok(Object.isFrozen(word) && Object.isFrozen(word.changed));
});

test('without a word about it, nobody said what changed. `{}` says that nothing did', () => {
  assert.equal(spokenOf({}, undefined, []).word.isUntold, true);
  assert.deepEqual(spokenOf({}, {}, []).word, { changed: [], reads: [] });
});

test('what cannot be written down has changed all the same', () => {
  const { changes, unseen, word } = spokenOf({}, { picture: new Map(), order: 'A', prototype: 'v2' }, []);
  assert.deepEqual(changes, { picture: undefined, order: 'A' });
  assert.deepEqual([...unseen].sort(), ['picture', 'prototype']);
  assert.deepEqual([[...word.changed].sort(), word.unseen, word.isUntold], [['order', 'picture', 'prototype'], unseen, undefined]); // prettier-ignore
});

test('a forgotten `await`, or a bare text: something changed, and nobody can read what', () => {
  for (const wrong of [Promise.resolve({}), 'order', 7, null, []]) {
    const { changes, unseen, word } = spokenOf({}, wrong, []);
    assert.deepEqual([changes, unseen, word.changed, word.unseen, word.isUntold], [{}, [], [], ['changes'], true]);
  }
});
