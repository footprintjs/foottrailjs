import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHiding } from '../hiding/index.ts';
import { checkAction, headOf } from './head.ts';

const nothing = createHiding([]);
const card = createHiding(['card']);
const now = () => 7;

test('it holds what is said, and nothing else', () => {
  assert.deepEqual(headOf('send', { by: 'user' }, nothing, now), {
    action: 'send',
    by: { kind: 'user', saidBy: 'app' },
    at: 7,
  });
  const more = { by: 'agent', approved: 'user', does: 'Sends', reads: [], input: { to: 'Ann' }, at: 3 } as const;
  assert.deepEqual(headOf('send', more, nothing, now), {
    action: 'send',
    does: 'Sends',
    by: { kind: 'agent', saidBy: 'app' },
    approved: { kind: 'user', saidBy: 'app' },
    at: 3,
    input: { to: 'Ann' },
    knowsReads: true,
  });
});

test('what cannot be written down is named', () => {
  const { input, unseen } = headOf('send', { by: 'user', input: new Map() }, nothing, now);
  assert.deepEqual([input, unseen], [undefined, ['input']]);
});

test('hidden is hidden, and a bare value could be the very thing', () => {
  assert.deepEqual(headOf('a', { by: 'user', input: { card: 1 } }, card, now).input, { card: 'REDACTED' });
  const bare = headOf('a', { by: 'user', input: '4111', about: 4111 }, card, now);
  assert.deepEqual([bare.input, bare.about, bare.unseen], [undefined, undefined, ['input', 'about']]);
  assert.equal(headOf('a', { by: 'user', input: '4111' }, nothing, now).input, '4111');
  assert.equal(headOf('a', { by: 'user', input: null }, card, now).input, null);
});

test('what becomes a bare value when it is written down is one too', () => {
  const written = { card: '4111', toJSON: () => '4111' };
  assert.deepEqual(headOf('a', { by: 'user', input: written }, card, now).unseen, ['input']);
});

test('a name can hide all that was given', () => {
  const hiding = createHiding(['input']);
  for (const input of [{ to: 'Ann' }, '4111']) {
    const head = headOf('pay', { by: 'user', input }, hiding, now);
    assert.deepEqual([head.input, head.unseen], ['REDACTED', undefined]);
  }
});

test('what was missing stands there only when something was', () => {
  const { against } = headOf('a', { by: 'user', against: ['Choose an order'] }, card, now);
  assert.deepEqual(against, ['Choose an order']);
  assert.ok(!('against' in headOf('a', { by: 'user', against: [] }, card, now)));
});

test('a name that foottrace uses for itself is refused, and the message says why', () => {
  for (const wrong of ['', 'a#1', 'a/b', '~a', 7, undefined])
    assert.throws(() => checkAction(wrong), /Leave out #, \/ and ~\. joined and outside are taken/);
});

test('what nobody did has names of its own, and no action of an app may be called so', () => {
  for (const name of ['joined', 'outside']) {
    assert.throws(() => checkAction(name), TypeError);
    assert.throws(() => headOf(name, { by: 'user' }, nothing, now), TypeError);
    assert.equal(headOf(name, { by: 'unknown' }, nothing, now).action, name);
  }
});
