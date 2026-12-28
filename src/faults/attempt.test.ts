import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attempt } from './attempt.ts';

const never = (fault: unknown) => assert.fail(String(fault));

test('it takes what is there', () => {
  assert.equal(
    attempt(() => 7, 'none', never),
    7,
  );
});

test('or else the other one, and tells what broke', () => {
  const faults: unknown[] = [];
  const breaks = () => {
    throw 'broken';
  };
  assert.equal(
    attempt(breaks, 'none', (fault) => faults.push(fault)),
    'none',
  );
  assert.deepEqual(faults, ['broken']);
  assert.equal(attempt(breaks, 'none'), 'none', 'nobody has to hear of it');
});
