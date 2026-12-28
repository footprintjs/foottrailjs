import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHiding } from './hiding.ts';

const hiding = createHiding(['card']);

test('without hidden names everything stays the very same', () => {
  const value = { card: 1 };
  assert.equal(createHiding([]).cover('order', value), value);
  assert.deepEqual(createHiding([]).scrubOf('card', 1), { fields: [] });
});

test('what the app says is told as plain data, and without what is hidden', () => {
  const given = { say: 'Sent', input: { card: 1, to: 'Ann' }, card: 7, picture: new Map() };
  const good = { say: 'Sent', input: { card: 'REDACTED', to: 'Ann' }, card: 'REDACTED', picture: undefined };
  assert.deepEqual(hiding.mayBeTold(given), { good, unseen: ['picture'] });
  for (const each of [hiding, createHiding([])]) assert.ok(Object.isFrozen(each.mayBeTold(given).good));
});

test('foottrace hears which places to cover', () => {
  assert.deepEqual(hiding.scrubOf('order', { card: 1, list: [{ card: 2 }] }), { fields: ['card', 'list.0.card'] });
  assert.deepEqual(hiding.scrubOf('order', { name: 'Ann' }), { fields: [] });
});

test('all of it is covered when its own name is hidden, or when a place cannot be said to foottrace', () => {
  assert.deepEqual(hiding.scrubOf('card', '4111'), { whole: true });
  assert.deepEqual(hiding.scrubOf('order', { 'a.b': { card: 1 } }), { whole: true });
  assert.deepEqual(hiding.scrubOf('order', JSON.parse('{ "__proto__": { "card": 1 } }')), { whole: true });
});
