import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as paths from 'foottrace/paths';
import { taken } from './taken.ts';

test('it takes what is plain, and names the rest', () => {
  assert.deepEqual(taken({ order: 'A-17', then: () => {}, picture: new Map() }), {
    good: { order: 'A-17', then: undefined, picture: undefined },
    unseen: ['then', 'picture'],
  });
});

test('`undefined` stays, as it takes a name away', () => {
  assert.deepEqual(taken({ order: undefined }), { good: { order: undefined }, unseen: [] });
});

test('a getter that breaks stops nobody', () => {
  const given = {
    get order() {
      throw new Error('no');
    },
  };
  assert.deepEqual(taken(given).unseen, ['order']);
});

test('what can be no name in a record is named too, as nobody else would notice', () => {
  const { STATE_PATH_SEPARATOR: sign = '\u001f' } = paths; // foottrace 2 and 3 have it too, and do not say so
  const odd = `b${sign}c`;
  const given = { ...JSON.parse('{ "__proto__": 1, "a": 2 }'), prototype: 'v2', [odd]: 3 };
  assert.deepEqual(taken(given), { good: { a: 2 }, unseen: ['__proto__', 'prototype', odd] });
});
