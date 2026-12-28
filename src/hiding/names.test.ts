import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiddenNames } from './names.ts';

test('a list of names is taken, each once', () => {
  assert.deepEqual([...hiddenNames(['card', 'mail', 'card'])], ['card', 'mail']);
});

test('anything else is refused, as nobody would hear that nothing is hidden', () => {
  for (const wrong of [null, undefined, 'card', [7], ['card', 7], [''], {}])
    assert.throws(() => hiddenNames(wrong), /a list of names/);
});

test('a path or a pattern would find nothing, so it is refused with a word about what to say', () => {
  for (const wrong of ['owner.mail', '*', 'cards[0]']) assert.throws(() => hiddenNames([wrong]), /Say only "mail"/);
});
