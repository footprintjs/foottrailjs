import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOutside } from './outside.ts';

function around() {
  const said: string[] = [];
  const outside = createOutside(
    () => said.push('fault'),
    (isRead) => said.push(isRead ? 'reads again' : 'cannot read'),
  );
  /** The trail goes on. Could everybody say what happened? */
  const goesOn = () => (outside.before(), outside.isRead());
  return { ...outside, goesOn, said };
}

test('everybody is asked, in the order in which they came', () => {
  const { listen, goesOn, said } = around();
  listen(() => said.push('a'));
  listen(() => said.push('b'));
  assert.equal(goesOn(), true);
  assert.deepEqual(said, ['a', 'b']);
});

test('one that breaks stops nobody, and it is said once, and once more when it is well again', () => {
  const { listen, goesOn, said } = around();
  let isWell = false;
  listen(() => {
    if (!isWell) throw new Error('no');
  });
  listen(() => said.push('b'));
  assert.deepEqual([goesOn(), goesOn()], [false, false]);
  isWell = true;
  assert.equal(goesOn(), true);
  assert.deepEqual(said, ['fault', 'cannot read', 'b', 'fault', 'b', 'reads again', 'b']);
});

test('one that would say it later cannot say it: nobody waits for that', async () => {
  const { listen, goesOn, said } = around();
  listen(async () => Promise.reject(new Error('no')));
  assert.equal(goesOn(), false);
  await new Promise((resolve) => setTimeout(resolve));
  assert.deepEqual(said, ['fault', 'cannot read']);
});

test('whoever writes while somebody is asked asks nobody again', () => {
  const { listen, before, said } = around();
  listen(() => {
    said.push('a');
    before();
  });
  before();
  assert.deepEqual(said, ['a']);
});

test('whoever stops is asked a last time, and then no more', () => {
  const { listen, before, said } = around();
  const { stop } = listen(() => said.push('a'));
  stop();
  before();
  assert.deepEqual(said, ['a']);
});

test('when one that breaks stops, what happens can be read again', () => {
  const { listen, goesOn, said } = around();
  const { stop } = listen(() => {
    throw new Error('no');
  });
  assert.equal(goesOn(), false);
  stop();
  assert.deepEqual([goesOn(), said], [true, ['fault', 'cannot read', 'fault', 'reads again']]);
  stop();
  assert.equal(said.length, 4, 'and that is said once');
});
