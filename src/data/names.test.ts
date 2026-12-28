import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anyOf, namesOf } from './names.ts';

test('each name is there once, in the order in which they came', () => {
  assert.deepEqual(namesOf(['b', 'a', 'b']), ['b', 'a']);
  assert.deepEqual(namesOf(new Set(['a'])), ['a']);
});

test('nobody can change the list, and it is not the one that was given', () => {
  const given = ['b', 'a'];
  const names = namesOf(given);
  assert.throws(() => (names as string[]).sort(), TypeError);
  given.push('c');
  assert.deepEqual(names, ['b', 'a']);
});

test('a bare text is no list, or it would become a list of its letters', () => {
  assert.throws(() => namesOf('order'), /no list of names: order/);
});

test('without any name there is no list', () => {
  assert.deepEqual([anyOf([]), anyOf(['a', 'a'])], [undefined, ['a']]);
});
