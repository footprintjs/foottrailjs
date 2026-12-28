import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemory } from './memory.ts';

const head = { action: 'send', by: { kind: 'user', saidBy: 'app' }, at: 0, knowsReads: true } as const;
const never = () => {};
function memory(options = {}) {
  const made = createMemory({ start: { order: 'A' }, redact: [], ...options });
  const step = made.book.open(head);
  const began = made.began(['order']);
  const say = (told?: unknown) => made.say(step, began, { ended: 'done' }, told);
  return { ...made, say };
}

test('each word is one entry of the record and one word in the row', () => {
  const { say, book, record } = memory();
  say({ sent: true });
  say({ sent: false, order: 'A' });
  const { commitLog, reads } = record();
  assert.deepEqual(
    commitLog.map(({ runtimeStageId }) => runtimeStageId),
    ['send#0', 'send#1'],
  );
  assert.deepEqual([book.row('send#0')!.entries, book.row('send#0')!.changed], [['send#0', 'send#1'], ['sent', 'order']]); // prettier-ignore
  assert.deepEqual([...reads.keys()], ['send#0', 'send#1']);
});

test('whoever looks keeps the state that it began with, and cannot change it', () => {
  const { say, look, state } = memory();
  const before = look(never);
  say({ order: 'B' });
  assert.deepEqual([before.order, look(never).order], ['A', 'B']);
  assert.deepEqual([state(null), state('send#0'), state()], [{ order: 'A' }, { order: 'B' }, { order: 'B' }]);
  assert.throws(() => ((before as { order: string }).order = 'C'), TypeError);
});

test('it knows every name that has ever been there, also after opening a file', () => {
  const { say, hasHad, save } = memory();
  say({ order: undefined, card: new Map() });
  const names = ['order', 'card', 'mail'];
  assert.deepEqual(names.map(hasHad), [true, true, false]);
  const file = save();
  assert.deepEqual(names.map(memory({ start: file.start, saved: file }).hasHad), [true, true, false]);
});

test('a value that nobody could write down is lost, also in a file, until somebody tells it again', () => {
  const { say, isLost, look, save } = memory();
  say({ order: new Map([['id', 'B']]) });
  assert.deepEqual([isLost('order'), 'order' in look(never)], [true, false]);
  const file = JSON.parse(JSON.stringify(save()));
  const opened = memory({ start: file.start, saved: file });
  assert.ok(opened.isLost('order'));
  opened.say({ order: 'C' });
  assert.ok(!opened.isLost('order'));
  opened.say({ order: undefined }); // it is gone, and everybody knows that
  assert.ok(!opened.isLost('order'));
});

test('what somebody else has hidden is lost too, when the trail begins and when a step says it', () => {
  const { isLost, look, say, state } = memory({ start: { card: 'REDACTED', order: 'A' } });
  assert.deepEqual([isLost('card'), { ...look(never) }], [true, { order: 'A' }]);
  say({ customer: { name: 'Ann', mail: 'REDACTED' } });
  assert.deepEqual([isLost('customer'), 'customer' in look(never)], [true, false]);
  assert.deepEqual(state(), { card: 'REDACTED', order: 'A', customer: { name: 'Ann', mail: 'REDACTED' } });
  say({ customer: { name: 'Ann' } });
  assert.deepEqual([isLost('customer'), look(never).customer], [false, { name: 'Ann' }]);
});

test('a name that no record can hold is lost from the start, so nobody is shown a value that may be old', () => {
  const start = { prototype: 'v1', constructor: 'v1', order: 'A' };
  const { isLost, look, say, state, record, save } = memory({ start });
  assert.deepEqual([state(), record().initialState, save().start], [{ order: 'A' }, { order: 'A' }, { order: 'A' }]);
  assert.deepEqual([isLost('prototype'), isLost('constructor'), { ...look(never) }], [true, true, { order: 'A' }]);
  say({ prototype: 'v2' });
  assert.deepEqual([state(), isLost('prototype')], [{ order: 'A' }, true]);
  const file = JSON.parse(JSON.stringify(save()));
  assert.ok(memory({ start: file.start, saved: file }).isLost('constructor'));
});

test('nobody can change the start, whoever got it', () => {
  for (const options of [{}, { redact: ['card'] }])
    assert.ok(Object.isFrozen(memory({ start: { card: '4111', order: 'A' }, ...options }).record().initialState));
});

test('after opening, what was hidden is lost until somebody tells it again', () => {
  const start = { card: '4111', cards: [{ card: '4222' }], order: 'A' };
  const first = memory({ start, redact: ['card'] });
  first.say({ note: 'hello' });
  assert.ok(!first.isLost('card'));
  const file = JSON.parse(JSON.stringify(first.save()));
  assert.ok(!JSON.stringify(file).includes('4111'));
  const again = memory({ start: file.start, redact: file.redact, saved: file });
  assert.deepEqual(['card', 'cards', 'order', 'note'].map(again.isLost), [true, true, false, false]);
  assert.deepEqual({ ...again.look(never) }, { order: 'A', note: 'hello' });
  again.say({ card: '4333' });
  assert.deepEqual([again.isLost('card'), again.look(never).card, again.state().card], [false, '4333', 'REDACTED']);
});
