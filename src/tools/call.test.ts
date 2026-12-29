import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callOf } from './call.ts';

test('a look and an ask, as an agent takes them', () => {
  assert.deepEqual(callOf({ name: 'look', input: { about: 'voucher' } }), { look: 'voucher' });
  assert.deepEqual(callOf({ name: 'look', input: { about: 'rows', input: {} } }), { look: 'rows', input: {} });
  assert.deepEqual(callOf({ id: 'c-1', name: 'ask', input: { action: 'open', input: { order: 'B' } } }), {
    ask: 'open',
    input: { order: 'B' },
    call: 'c-1',
  });
});

test('a look needs nothing, whatever stands in the place of its input', () => {
  for (const input of [undefined, null, {}, 'x', 7]) assert.deepEqual(callOf({ name: 'look', input }), { look: '' });
});

test('words are a text. What is none looks for nothing, and never breaks: else the calls after it get no answer', () => {
  for (const about of [7, ['voucher'], { toString: 1 }, { toString: null, valueOf: null }, null])
    assert.deepEqual(callOf({ name: 'look', input: { about } }), { look: '' });
});

test('nothing but the parts it knows goes on: a model cannot hand over a yes, or who acts', () => {
  const input = { action: 'send', input: 1, confirm: true, by: 'user', approvedBy: 'user', call: 'x' };
  assert.deepEqual(callOf({ name: 'ask', input }), { ask: 'send', input: 1 });
});

test('what is no call at all asks for nothing', () => {
  for (const call of [null, undefined, 'look', 7])
    assert.deepEqual(callOf(call as never), { ask: '', input: undefined });
});

test('what names no action asks for nothing. So it does nothing, and gets an answer all the same', () => {
  for (const input of [undefined, null, {}, { action: 7 }, 'open'])
    assert.equal(callOf({ name: 'ask', input }).ask, '');
  assert.deepEqual(callOf({ id: 'c-2', name: 'open', input: { action: 'open' } }), {
    ask: '',
    input: undefined,
    call: 'c-2',
  });
});
