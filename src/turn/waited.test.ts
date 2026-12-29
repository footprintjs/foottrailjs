import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { test } from 'node:test';
import { breaks } from '../testing/index.ts';
import { whileWaited } from './waited.ts';

test('the work goes on, and hears at once when nobody waits for it any more', async () => {
  const heard: string[] = [];
  const caller = new AbortController();
  const work = whileWaited(
    caller.signal,
    () => heard.push('gone'),
    async () => (caller.abort(), heard.push('work'), 'done'),
  );
  assert.deepEqual([await work, heard], ['done', ['gone', 'work']]);
});

test('when it is over nothing of it stays behind, however long the caller lives. It needs no caller either', async () => {
  const { signal } = new AbortController();
  const never = () => assert.fail();
  assert.equal(await whileWaited(signal, never, async () => 'done'), 'done');
  await assert.rejects(
    whileWaited(signal, never, async () => breaks(new Error('broken'))()),
    /broken/,
  );
  assert.equal(await whileWaited(undefined, never, async () => 'done'), 'done');
  assert.deepEqual(getEventListeners(signal, 'abort'), []);
});
