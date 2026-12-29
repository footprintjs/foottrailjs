import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Offer } from '../actions/index.ts';
import type { StepRow } from '../steps/index.ts';
import { shortLook } from './look.ts';

const can = (action: string, more: Partial<Offer> = {}): Offer => ({ action, does: `Does ${action}`, ...more });
const cannot = (action: string, ...why: unknown[]): Offer => can(action, { refused: 'not now', why });
const step = (more: Partial<Record<keyof StepRow, unknown>> = {}) =>
  ({ id: 'send#0', at: 7, action: 'send', by: { kind: 'user' }, ended: 'done', changed: [], entries: ['send#0'], ...more }) as StepRow; // prettier-ignore
const look = (given: { offers?: Offer[]; happened?: StepRow[] }, words = '') =>
  shortLook({ offers: [], happened: [], state: {}, ...given }, words);
const names = (offers: readonly { action: string }[]) => offers.map(({ action }) => action);
const many = (count: number, make: (name: string) => Offer) => Array.from({ length: count }, (_, n) => make(`a${n}`));

test('it says in full what can be done now, and names the rest, once for each reason', () => {
  const offers = [cannot('pay', 'No order'), can('open', { takes: { id: 'text' } }), cannot('send', 'No order'), cannot('print', { page: 'stock' })]; // prettier-ignore
  assert.deepEqual(shortLook({ offers, happened: [], state: { order: 'A' } }, ''), {
    offers: [{ action: 'open', does: 'Does open', takes: { id: 'text' } }],
    notNow: [
      { why: ['No order'], actions: ['pay', 'send'] },
      { why: [{ page: 'stock' }], actions: ['print'] },
    ],
    happened: [],
    state: { order: 'A' },
  });
});

test('two that share only a part of their reasons keep all of them', () => {
  const offers = [cannot('pay', 'No order', 'No card'), cannot('send', 'No order'), cannot('print', 'No order', 'No card')]; // prettier-ignore
  assert.deepEqual(look({ offers }).notNow, [
    { why: ['No order', 'No card'], actions: ['pay', 'print'] },
    { why: ['No order'], actions: ['send'] },
  ]);
});

test('what somebody looks for comes first, and in full, also when it cannot be done now', () => {
  const offers = [can('open'), cannot('pay', 'No order'), cannot('send', 'No order'), can('close')];
  const { offers: told, notNow } = look({ offers }, 'send');
  assert.deepEqual(names(told), ['send', 'open', 'close']);
  assert.deepEqual([told[0].refused, told[0].why], ['not now', ['No order']]);
  assert.deepEqual(notNow, [{ why: ['No order'], actions: ['pay'] }]);
});

test('it says how many have the words, as the rest follows them, and nothing about that when nobody has searched', () => {
  const offers = [can('open'), cannot('open-stock', 'Closed'), can('print')];
  assert.deepEqual(
    ['open stock', 'open', 'refund', ''].map((words) => look({ offers }, words).found),
    [2, 1, 0, undefined],
  );
  assert.deepEqual(names(look({ offers }, 'refund').offers), ['open', 'print']);
});

test('what is very long is told only to whoever looks for it by its name', () => {
  const takes = { text: 'a'.repeat(1000) };
  const offers = [can('open', { takes, does: 'b'.repeat(301) })];
  const [short] = look({ offers }).offers;
  assert.deepEqual([short.takes, short.does.length], ['Look for open to see it.', 300]);
  assert.deepEqual(look({ offers }, 'open').offers, offers);
  assert.deepEqual(look({ offers }, 'does open').offers, [short], 'other words may find many');
});

test('what is told whole is the very offer that came in, so whoever asks can tell it from one that was cut', () => {
  const long = [can('open', { does: 'b'.repeat(301) }), can('send', { takes: 'a'.repeat(999) })];
  const whole = can('print', { takes: { page: 'number' } });
  const isWhole = (words?: string) => [...long, whole].map((offer) => look({ offers: [...long, whole] }, words).offers.includes(offer)); // prettier-ignore
  assert.deepEqual([isWhole(), isWhole('open')], [[false, false, true], [true, false, true]]); // prettier-ignore
});

test('in a large app it stays short, and says how many it has left out', () => {
  const offers = [...many(45, can), ...many(43, (name) => cannot(name, 'No order'))];
  const { offers: told, notNow, more } = look({ offers });
  assert.deepEqual([told.length, notNow[0].actions.length, more], [40, 40, 8]);
  assert.equal(names(look({ offers: many(45, can) }, 'a44').offers)[0], 'a44');
  assert.equal(look({ offers: many(40, can) }).more, undefined);
});

test('of what has happened it says the last steps, and how many there were before', () => {
  const happened = Array.from({ length: 23 }, (_, n) => step({ action: `s${n}` }));
  const { happened: told, earlier } = look({ happened });
  assert.deepEqual([told.length, told[0].action, told[19].action, earlier], [20, 's3', 's22', 3]);
  assert.equal(look({ happened: happened.slice(3) }).earlier, undefined);
});

test('it leaves out only what was done, as the rest may have been done all the same. A yes stays too: only the app has heard of that', () => {
  const some = [{ ended: 'at work' }, {}, { ended: 'failed' }, { approved: { kind: 'user' } }, {}, { ended: 'no answer' }]; // prettier-ignore
  const happened = Array.from({ length: 26 }, (_, n) => step({ action: `s${n}`, ...some[n] }));
  const { happened: told, earlier } = look({ happened });
  assert.deepEqual([names(told).slice(0, 5), told.length, earlier], [['s0', 's2', 's3', 's5', 's6'], 24, 2]);
});

test('a step says who it was, who has said yes, how it ended and what has changed, and nothing for a machine', () => {
  const full = step({ approved: { kind: 'user', id: 'Ann' }, by: { kind: 'agent', call: 'c1' }, input: { sum: 3 }, changed: ['sent'], incomplete: ['reads'] }); // prettier-ignore
  assert.deepEqual(look({ happened: [full, step({ ended: 'failed', why: 'cut', incomplete: ['changed', 'reads'] })] }).happened, [
    { step: 'send#0', action: 'send', by: 'agent', approvedBy: 'user', input: { sum: 3 }, ended: 'done', changed: ['sent'] },
    { step: 'send#0', action: 'send', by: 'user', ended: 'failed', why: 'cut', changed: [], incomplete: ['changed'] },
  ]); // prettier-ignore
});

test('a step with a long input or a long reason is short too', () => {
  const [{ input, why }] = look({ happened: [step({ input: 'a'.repeat(1000), why: 'b'.repeat(301) })] }).happened;
  assert.deepEqual([input, why!.length], ['It is too long to say here.', 300]);
});

test('where nothing is, it says so in the same form', () => {
  assert.deepEqual(look({}), { offers: [], notNow: [], happened: [], state: {} });
});
