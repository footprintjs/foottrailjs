import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SharedMemory } from 'foottrace/write';
import { entryOf } from './entry.ts';

const live = () => new SharedMemory(undefined, { order: 'A', list: [1] });
const said = { id: 'open#0', action: 'open', changes: {}, reads: [], knowsReads: true };
const nothing = () => ({});

test('it holds what has changed, and changes the state', () => {
  const state = live();
  const entry = entryOf(state, { ...said, changes: { order: 'B', sent: true } }, nothing);
  assert.deepEqual(entry.overwrite, { order: 'B', sent: true });
  assert.equal(entry.runtimeStageId, 'open#0');
  assert.deepEqual(state.getState(), { order: 'B', list: [1], sent: true });
});

test('of a value that is the same as before, it holds nothing', () => {
  assert.deepEqual(entryOf(live(), { ...said, changes: { order: 'A' } }, nothing).trace, []);
});

test('`undefined` takes a name away', () => {
  const state = live();
  assert.deepEqual(entryOf(state, { ...said, changes: { order: undefined } }, nothing).trace[0].verb, 'delete');
  assert.deepEqual(state.getState(), { list: [1] });
});

test('of a list that has grown it holds the new part', () => {
  const entry = entryOf(live(), { ...said, changes: { list: [1, 2] } }, nothing);
  assert.equal(entry.trace[0].verb, 'append');
});

test('what is covered is not in it, and the state has it', () => {
  const state = live();
  const entry = entryOf(state, { ...said, changes: { card: '4111' } }, () => ({ whole: true }));
  assert.ok(!JSON.stringify(entry).includes('4111'));
  assert.equal(state.getState().card, '4111');
});

test('it says what was read, and whether that is all', () => {
  const known = entryOf(live(), { ...said, changes: { sent: true }, reads: ['order'] }, nothing);
  assert.deepEqual(known.trace[0].readKeys, ['order']);
  assert.equal(known.untrackedSources, undefined);
  assert.ok(entryOf(live(), { ...said, knowsReads: false }, nothing).untrackedSources);
});
