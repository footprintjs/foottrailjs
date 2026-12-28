import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onlyGiven, withChanges } from './values.ts';

test('a name without a value is not there, and nobody can change the rest', () => {
  const row = onlyGiven({ a: 1, b: undefined, c: null });
  assert.deepEqual(Object.keys(row), ['a', 'c']);
  assert.ok(Object.isFrozen(row));
});

test('the next state holds the changes, and the one before it stays as it was', () => {
  const before = Object.freeze({ order: 'A', note: 'hello' });
  assert.deepEqual(withChanges(before, { order: 'B', sent: true, note: undefined }), { order: 'B', sent: true });
  assert.deepEqual(before, { order: 'A', note: 'hello' });
});

test('what has not changed is the very same, and nobody can change the rest', () => {
  const list = Object.freeze([1]);
  const next = withChanges({ list }, { order: 'A' });
  assert.ok(next.list === list && Object.isFrozen(next));
});
