import assert from 'node:assert/strict';
import { test } from 'node:test';
import { covered, coveredIn, HIDDEN, type Way } from './covered.ts';

const hidden = new Set(['card', 'mail']);

test('a hidden name is covered at every depth, and the rest stays', () => {
  const given = { name: 'Ann', card: '4111', people: [{ mail: 'a@b', age: 7 }] };
  assert.deepEqual(covered('order', given, hidden), {
    name: 'Ann',
    card: HIDDEN,
    people: [{ mail: HIDDEN, age: 7 }],
  });
});

test('all of a value is covered when its own name is hidden, also an object', () => {
  assert.equal(covered('card', { number: '4111' }, hidden), HIDDEN);
});

test('a name with dots says places too', () => {
  const given = { 'customer.card': 1, 'card.number': 2, 'customer.name': 'Ann', postcard: 3 };
  assert.deepEqual(covered('', given, hidden), {
    'customer.card': HIDDEN,
    'card.number': HIDDEN,
    'customer.name': 'Ann',
    postcard: 3,
  });
  assert.equal(covered('customer.card', '4111', hidden), HIDDEN);
});

test('a name without a value has nothing to hide', () => {
  assert.equal(covered('card', undefined, hidden), undefined);
});

test('it says which places it has covered', () => {
  const ways: Way[] = [];
  covered('order', { card: 1, people: [{ mail: 'a' }] }, hidden, (way) => ways.push(way));
  assert.deepEqual(ways, [['card'], ['people', '0', 'mail']]);
});

test('nobody can change what comes back', () => {
  const told = covered('order', { list: [1] }, hidden) as { list: number[] };
  assert.ok(Object.isFrozen(told) && Object.isFrozen(told.list));
});

test('it finds the names of which nobody can say the value, whoever has covered it', () => {
  const values = { order: 'A', card: HIDDEN, people: [{ name: 'Ann', card: HIDDEN }, {}], none: null, gone: undefined };
  assert.deepEqual(coveredIn(values), ['card', 'people']);
  assert.deepEqual(coveredIn({ order: 'REDACTED by hand' }), [], 'it is the very word, and nothing else');
});
