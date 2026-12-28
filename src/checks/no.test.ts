import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noOf } from './no.ts';

test('it is plain data, with a list of its own, and nobody can change it', () => {
  const why = ['Too much'];
  const no = noOf('does not fit', why);
  why.push('Too late');
  assert.deepEqual(no, { refused: 'does not fit', why: ['Too much'] });
  assert.ok(Object.isFrozen(no) && Object.isFrozen(no.why));
});
