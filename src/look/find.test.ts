import assert from 'node:assert/strict';
import { test } from 'node:test';
import { find } from './find.ts';

const all = [
  { action: 'order.open', does: 'Opens an order' },
  { action: 'order.note', does: 'Puts a note on the open order' },
  { action: 'stock.open', does: 'Goes to the stock' },
];
const found = (words: unknown, among = all) => find(among, words as string).map(({ action }) => action);

test('whoever knows the very name gets this one alone', () => {
  assert.deepEqual(found('order.open'), ['order.open']);
});

test('words find those that fit best first, by the name or by what it does', () => {
  assert.deepEqual(found('note open'), ['order.note', 'order.open', 'stock.open']);
  assert.deepEqual(found('STOCK, please!'), ['stock.open'], 'large or small, and whatever stands between them');
  assert.deepEqual(found('orde'), ['order.open', 'order.note'], 'a part of a word is enough');
  assert.deepEqual(found('größe', [{ action: 'size', does: 'Ändert die Größe' }]), ['size'], 'in any language');
});

test('a word that few of them have says more than those that stand everywhere', () => {
  const many = Array.from({ length: 12 }, (_, n) => ({ action: `page-${n}`, does: 'Opens a page of the order' }));
  const refund = { action: 'refund', does: 'Gives money back' };
  assert.equal(found('the refund for the order', [...many, refund])[0], 'refund');
  assert.equal(found('refund of the order', [...many, refund, { action: 'ask', does: 'Asks for a refund of an order' }])[0], 'ask'); // prettier-ignore
});

test('it finds nothing without words, nor with those that nobody has', () => {
  for (const words of ['', ' ', '?!', 'printer', undefined, null, {}])
    assert.deepEqual(found(words), [], String(words));
});

test('of many, only the first ten are said', () => {
  const many = Array.from({ length: 12 }, (_, n) => ({ action: `row-${n}`, does: 'Opens a row' }));
  assert.deepEqual(found('row', many), many.slice(0, 10).map(({ action }) => action)); // prettier-ignore
});
