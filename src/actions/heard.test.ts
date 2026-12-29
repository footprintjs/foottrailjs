import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StepRow } from '../steps/index.ts';
import { heardOf } from './heard.ts';

const row = (more: Partial<StepRow> = {}): StepRow => ({
  id: 'send#0',
  action: 'send',
  by: { kind: 'agent', saidBy: 'app' },
  at: 0,
  ended: 'done',
  changed: [],
  reads: [],
  entries: ['send#0'],
  ...more,
});

test('an agent hears how it ended, what the app says, what it has changed, and nothing else', () => {
  const state = { order: 'A', sent: 3 };
  const heard = heardOf(row({ changed: ['sent'], input: 7, does: 'Sends' }), 'Sent', state);
  assert.deepEqual(heard, { ended: 'done', step: 'send#0', say: 'Sent', changes: { sent: 3 } });
  const failed = heardOf(row({ ended: 'failed', why: 'cut' }), undefined, state);
  assert.deepEqual(failed, { ended: 'failed', step: 'send#0', why: 'cut', changes: {} });
});

test('what is gone, and what nobody can say, stands there all the same, also in JSON', () => {
  const { changes } = heardOf(row({ changed: ['order', 'photo'], unseen: ['photo'] }), undefined, { sent: 3 });
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), { order: null, photo: null });
  const { changes: odd } = heardOf(row({ changed: ['constructor'], unseen: ['constructor'] }), undefined, {});
  assert.equal(JSON.stringify(odd), '{"constructor":null}', 'and every object has something under this name');
});

test('when nobody has said all that it has changed, it hears that: only `{}` makes it safe to ask again', () => {
  const changes = (more: Partial<StepRow>) =>
    heardOf(row({ ended: 'failed', ...more }), undefined, { sent: 3 }).changes;
  assert.deepEqual(changes({ incomplete: ['reads'] }), {});
  assert.equal(changes({ incomplete: ['changed'] }), 'not known');
  assert.equal(changes({ incomplete: ['changed', 'reads'], changed: ['sent'] }), 'not known');
});

test('nobody can change it for the next one who hears it', () => {
  const { changes } = heardOf(row({ changed: ['sent'] }), undefined, { sent: 3 });
  assert.throws(() => delete (changes as Record<string, unknown>).sent, TypeError);
});
