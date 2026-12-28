import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keysReadFromMap, sliceForKey } from 'foottrace';
import { createRecord } from './record.ts';

const start = { order: 'A' };
const newRecord = () => createRecord({ start, shown: start, scrubOf: () => ({}) });
const said = (id: string, changes: object, reads: string[] = []) => ({
  id,
  action: id.split('#')[0],
  changes: { ...changes },
  reads,
  knowsReads: true,
});

test('it holds the entries in their order, and the state after each one', () => {
  const record = newRecord();
  record.write(said('open#0', { order: 'B' }), 0);
  record.write(said('send#1', { sent: true }), 1);
  assert.equal(record.length(), 2);
  const now = { order: 'B', sent: true };
  assert.deepEqual([null, 'open#0', 'send#1', undefined].map(record.stateAfter), [start, { order: 'B' }, now, now]);
});

test('it gives the entries up to one of them, and says why there is none', () => {
  const record = newRecord();
  record.write(said('open#0', { order: 'B' }), 0);
  record.write(said('send#1', { sent: true }), 1);
  const until = (entry?: string | null) => record.until(entry).commitLog.map(({ runtimeStageId }) => runtimeStageId);
  assert.deepEqual([until(null), until('open#0'), until()], [[], ['open#0'], ['open#0', 'send#1']]);
  for (const none of ['send#7', ''])
    assert.throws(() => until(none), { message: `There is no entry "${none}" in this trail. A step has its first one when it says something.` }); // prettier-ignore
});

test('an entry is dated to where its step began, so the way back leads there', () => {
  const record = newRecord();
  record.write(said('open#0', { answer: 'no' }), 0);
  const beganAt = record.length();
  record.write(said('open#2', { answer: 'yes' }), 1);
  record.write(said('send#1', { sent: true }, ['answer']), beganAt);
  const { commitLog } = record.until();
  const reads = new Map([['send#1', ['answer']]]);
  const { root } = sliceForKey(commitLog, 'sent', keysReadFromMap(reads));
  assert.deepEqual(
    root!.parents.map(({ runtimeStageId }) => runtimeStageId),
    ['open#0'],
  );
});

test('it goes on from the entries of a file', () => {
  const record = newRecord();
  record.write(said('open#0', { order: 'B' }), 0);
  const { commitLog } = record.until();
  const opened = createRecord({ start, shown: start, scrubOf: () => ({}), entries: commitLog });
  opened.write(said('open#1', { order: 'B', sent: true }), 1);
  assert.deepEqual(opened.until().commitLog[1].overwrite, { sent: true }, 'it knows what was there');
  assert.equal(opened.length(), 2);
});
