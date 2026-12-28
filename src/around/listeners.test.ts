import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createListeners } from './listeners.ts';

const soon = () => new Promise((resolve) => setTimeout(resolve));

const never = (fault: unknown) => assert.fail(String(fault));

test('they hear a moment later, each for itself', async () => {
  const heard: string[] = [];
  const { subscribe, tell } = createListeners<string>(never);
  const hear = (event: string) => heard.push(event);
  subscribe(hear);
  const leave = subscribe(hear);
  tell('a');
  assert.deepEqual(heard, []);
  await soon();
  leave();
  tell('b');
  await soon();
  assert.deepEqual(heard, ['a', 'a', 'b']);
});

test('one that leaves hears nothing any more, also not what was said before', async () => {
  const { subscribe, tell } = createListeners<string>(never);
  const leave = subscribe(() => assert.fail());
  tell('a');
  leave();
  await soon();
});

test('nobody can change what the next one hears', async () => {
  const { subscribe, tell } = createListeners<{ action: string }>(never);
  subscribe((event) => assert.throws(() => (event.action = 'something else'), TypeError));
  tell({ action: 'pay' });
  await soon();
});

test('one that breaks stops nobody, at once or later', async () => {
  const faults: unknown[] = [];
  const heard: string[] = [];
  const { subscribe, tell } = createListeners<string>((fault) => faults.push(fault));
  subscribe(() => {
    throw 'now';
  });
  subscribe(async () => {
    throw 'later';
  });
  subscribe((event) => heard.push(event));
  tell('a');
  await soon();
  assert.deepEqual(heard, ['a']);
  assert.deepEqual(faults.sort(), ['later', 'now']);
});
