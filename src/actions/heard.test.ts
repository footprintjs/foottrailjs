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

test('an agent hears how it ended, what the app says, and nothing else', () => {
  const heard = heardOf(row({ changed: ['sent'], input: 7, does: 'Sends' }), 'Sent');
  assert.deepEqual(heard, { ended: 'done', step: 'send#0', say: 'Sent', changed: 'yes' });
  assert.deepEqual(heardOf(row({ ended: 'failed', why: 'cut' }), undefined), {
    ended: 'failed',
    step: 'send#0',
    why: 'cut',
    changed: 'no',
  });
});

test('it hears whether something has changed, as only a `no` makes it safe to ask again', () => {
  const changed = (more: Partial<StepRow>) => heardOf(row({ ended: 'failed', ...more }), undefined).changed;
  assert.equal(changed({}), 'no');
  assert.equal(changed({ incomplete: ['reads'] }), 'no');
  assert.equal(changed({ incomplete: ['changed'] }), 'not known');
  assert.equal(changed({ incomplete: ['changed'], changed: ['sent'] }), 'yes');
  assert.equal(changed({ incomplete: ['changed'], unseen: ['changes'] }), 'yes');
  assert.equal(changed({ entries: ['send#0', 'send#1'] }), 'no');
});
