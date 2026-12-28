import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matters } from './matters.ts';

const uses = { reads: ['order'], writes: ['sent'] };

test('what it reads, what it changes, and what its rules have looked at', () => {
  for (const name of ['order', 'sent', 'limit']) assert.ok(matters(uses, ['limit'], ['note', name]), name);
  assert.ok(!matters(uses, ['limit'], ['note']));
});

test('nobody knows what has changed: it could be any of them', () => {
  assert.ok(matters(uses, [], undefined));
  assert.ok(!matters({ reads: [], writes: [] }, [], undefined), 'but it uses nothing');
});

test('an action that does not say both, what it reads and what it changes, could use anything', () => {
  for (const silent of [{}, { reads: ['order'] }, { writes: ['sent'] }]) {
    assert.ok(matters(silent, [], ['note']));
    assert.ok(matters(silent, [], undefined));
    assert.ok(!matters(silent, [], []), 'but nothing has changed');
  }
});

test('one that fits at any time is stopped by nothing', () => {
  for (const touched of [['order'], undefined]) assert.ok(!matters({ ...uses, anyTime: true }, ['order'], touched));
});
