import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore } from './store.ts';

test('the newest with a name speaks, and the one before it speaks again when it goes', () => {
  const { add, remove, speaking, names } = createStore();
  const [first, second] = [{ does: 'first' }, { does: 'second' }];
  add('send', first);
  add('send', second);
  assert.equal(speaking('send'), second);
  remove('send', second);
  assert.equal(speaking('send'), first);
  remove('send', first);
  assert.deepEqual([speaking('send'), names()], [undefined, []]);
});

test('one that is covered can go too, and whoever goes twice takes nothing from the others', () => {
  const { add, remove, speaking } = createStore();
  const [first, second] = [{ does: 'first' }, { does: 'second' }];
  add('send', first);
  add('send', second);
  remove('send', first);
  remove('send', first);
  assert.equal(speaking('send'), second);
  remove('open', first);
});

test('the names stand in the order in which they came', () => {
  const { add, names } = createStore();
  for (const name of ['send', 'open', 'send']) add(name, { does: name });
  assert.deepEqual(names(), ['send', 'open']);
});
