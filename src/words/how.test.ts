import assert from 'node:assert/strict';
import { test } from 'node:test';
import { howOf } from './how.ts';

test('without a word about it, it worked', () => {
  assert.equal(howOf(undefined, false).ended, 'done');
  assert.deepEqual(howOf({ changes: { sent: true }, say: 'Sent' }, false), {
    ended: 'done',
    changes: { sent: true },
    say: 'Sent',
  });
});

test('an empty word says nothing: many answers have an `error` that is empty', () => {
  for (const empty of [null, false, 0, ''])
    assert.equal(howOf({ failed: empty, noAnswer: empty, refused: empty }, false).ended, 'done');
});

test('it broke, nobody knows, or the app said no', () => {
  const why = (told: object) => (({ ended, why }) => [ended, why])(howOf(told, false));
  assert.deepEqual(why({ failed: 'a' }), ['failed', 'a']);
  assert.deepEqual(why({ noAnswer: 'a' }), ['no answer', 'a']);
  assert.deepEqual(why({ refused: 'a' }), ['refused', 'a']);
  assert.deepEqual(why({ refused: 'a', changes: {} }), ['refused', 'a']);
});

test('a no after something has changed did happen, so it is something that failed', () => {
  assert.equal(howOf({ refused: 'a', changes: { sent: true } }, false).ended, 'failed');
  assert.equal(howOf({ refused: 'a' }, true).ended, 'failed');
});

test('nor is it a no when something has changed and nobody can read what', () => {
  for (const changes of [Promise.resolve({}), new Map(), 'order', 0])
    assert.equal(howOf({ refused: 'a', changes: changes as never }, false).ended, 'failed', String(changes));
});

test('what is told later comes too late', () => {
  assert.throws(() => howOf(Promise.resolve({ failed: 'a' }) as never, false), TypeError);
});
