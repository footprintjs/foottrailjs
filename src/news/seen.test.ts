import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeen } from './seen.ts';

const send = { does: 'Sends it' };
const one = (name: string, action: object, ...why: unknown[]) => ({
  action,
  offer: { action: name, ...(why.length && { why }) },
});

test('before the first look all is news, and nothing is gone', () => {
  const seen = createSeen();
  assert.deepEqual([seen.isNews(one('send', send)), seen.gone([]), seen.could()], [true, [], new Set()]);
});

test('news is what has come, what can be done only now or no more, and what something else stands in the way of', () => {
  const seen = createSeen();
  const print = { does: 'Prints it' };
  seen.looks([one('send', send, { reason: 'No order' }), one('print', print)]);
  assert.deepEqual(seen.could(), new Set([print]));
  const isNews = (...given: Parameters<typeof one>) => seen.isNews(one(...given));
  assert.deepEqual([isNews('send', send, { reason: 'No order' }), isNews('print', print)], [false, false]);
  assert.ok(isNews('send', send), 'it can be done now');
  assert.ok(isNews('print', print, 'No paper'), 'it cannot be done any more');
  assert.ok(isNews('send', send, { reason: 'It is sent' }), 'the agent would give an old reason');
  assert.ok(isNews('pay', {}, 'No order'), 'it has come, also when it cannot be done');
  assert.ok(isNews('print', { ...print }), 'another one stands under this name');
});

test('what is not there any more is said by its name, until the next look', () => {
  const seen = createSeen();
  seen.looks([one('send', send), one('print', {})]);
  const now = [one('print', {})];
  assert.deepEqual(seen.gone(now), ['send']);
  seen.looks(now);
  assert.deepEqual(seen.gone(now), []);
});

test('whoever goes on from how it stood then hears what is new since, and what is not there any more', () => {
  const before = createSeen();
  before.looks([one('send', send), one('print', {})]);
  const then = before.last();
  before.looks([one('pay', {})]);
  const seen = createSeen(then);
  assert.deepEqual([seen.isNews(one('send', send)), seen.isNews(one('pay', {}))], [false, true]);
  assert.deepEqual([seen.gone([one('send', send)]), seen.could().has(send)], [['print'], true]);
});
