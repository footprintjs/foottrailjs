import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atOnce, isPromise } from './at-once.ts';

test('what is there comes back as it is', () => {
  const answer = { then: 'later' };
  assert.equal(atOnce(answer), answer);
  for (const value of [undefined, null, 0, 'then', [], [0, answer]]) assert.equal(atOnce(value), value);
});

test('a promise is refused, and so is a question to a database', () => {
  assert.ok(isPromise({ then() {} }) && isPromise(Promise.resolve()));
  const later = { then: () => assert.fail('nobody asks it') };
  for (const each of [later, [later], [7, later]]) assert.throws(() => atOnce(each), /at once/);
});

test('when the promise breaks later, that does not end the program', async () => {
  const broken = async () => {
    throw new Error('nobody hears of this');
  };
  for (const later of [broken(), [broken()], [7, broken(), broken()]]) assert.throws(() => atOnce(later), TypeError);
  await new Promise((resolve) => setTimeout(resolve));
});

test('what breaks when somebody looks at it is no promise, and stops nobody', () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.equal(isPromise(proxy), false);
});
