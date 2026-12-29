import assert from 'node:assert/strict';
import { test } from 'node:test';
import { find } from './find.ts';

const all = [
  { action: 'order.open', does: 'Opens an order' },
  { action: 'order.note', does: 'Puts a note on the open order' },
  { action: 'stock.open', does: 'Goes to the stock' },
];
const found = (words: unknown, among = all) => find(among, words as string).map(({ action }) => action);

test('the one with the very name comes first, also when it cannot be done now, and hides no other one', () => {
  const refund = { action: 'refund', does: 'Refunds an order', refused: 'not now' } as const;
  const others = [
    { action: 'refund-all', does: 'Refunds all orders', refused: 'not now' } as const,
    { action: 'refund-shipping', does: 'Refunds the shipping' },
    { action: 'ask', does: 'Asks for a refund' },
  ];
  assert.deepEqual(found('refund', [...all, ...others, refund]), ['refund', 'refund-shipping', 'ask', 'refund-all']);
});

test('a very name is one word, whatever stands in it: who looks for one row gets no other rows', () => {
  const rows = Array.from({ length: 20 }, (_, n) => ({ action: `row.open[${n}]`, does: 'Opens a row' }));
  assert.deepEqual(found('row.open[1]', rows), ['row.open[1]']);
  assert.deepEqual(found('order.open'), ['order.open']);
  assert.equal(found('row.open', rows).length, 20, 'it is the name of none');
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

test('of those that fit as well, the ones that can be done now come first', () => {
  const old = { action: 'old-row', does: 'Opens a row', refused: 'not now' } as const;
  const more = [
    { action: 'row', does: 'Opens a row' },
    { action: 'new-row', does: 'Opens a new row' },
  ];
  assert.deepEqual(found('a row that opens', [old, ...more]), ['row', 'new-row', 'old-row']);
  assert.deepEqual(
    found('old row', [...more, old]),
    ['old-row', 'row', 'new-row'],
    'what fits better goes before that',
  );
});

test('only the first words of a very long text count, so nobody has to wait for it', () => {
  const words = Array.from({ length: 300 }, (_, at) => `w${at}`);
  const all = words.map((word) => ({ action: word, does: 'Something' }));
  assert.deepEqual(
    find(all, `none ${'x'.repeat(300)} w7`).map(({ action }) => action),
    [],
  );
  const long = 'a'.repeat(400);
  assert.equal(find([{ action: long, does: '' }], long).length, 1, 'the very name counts, however long it is');
});
