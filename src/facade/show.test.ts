import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action } from '../actions/index.ts';
import type { TrailOptions } from '../steps/index.ts';
import { breaks, newCore } from '../testing/index.ts';
import { show } from './show.ts';

const by = { kind: 'agent', saidBy: 'app' } as const;
async function shown(looks: Action['looks'], options: TrailOptions = {}) {
  const faults: unknown[] = [];
  const own = newCore({ onFault: (fault) => faults.push(fault), ...options });
  const heard = await show(own.core, { name: 'rows', action: { does: 'Shows rows', looks }, by, input: 2 });
  return { heard, faults, rows: own.rows() };
}

test('the agent hears the answer, and no step is left', async () => {
  for (const looks of [(input: number) => [input], async (input: number) => [input]]) {
    const { heard, rows } = await shown(looks);
    assert.deepEqual([heard, rows], [{ ended: 'done', say: [2], changes: {} }, []]);
  }
});

test('when it breaks, the agent hears why, nothing has changed, and the app is told, as there is no step', async () => {
  for (const looks of [breaks('No line'), async () => breaks('No line')()]) {
    const { heard, faults, rows } = await shown(looks);
    assert.deepEqual([heard, faults, rows], [{ ended: 'failed', why: 'No line', changes: {} }, ['No line'], []]);
  }
});

test('an answer that nobody can hand on is not an empty one: the agent hears that, and the app is told', async () => {
  const why = 'It answered, and nobody could read the answer.';
  for (const answer of [new Map([['a', 1]]), [{ id: 1n }], () => {}]) {
    const { heard, faults } = await shown(() => answer);
    assert.deepEqual([heard, faults.length], [{ ended: 'no answer', why, changes: {} }, 1]);
  }
  for (const say of [null, [], '', 0])
    assert.deepEqual((await shown(() => say)).heard, { ended: 'done', say, changes: {} });
  assert.deepEqual((await shown(() => undefined)).heard, { ended: 'done', changes: {} });
});

test('nothing that is hidden gets out, neither in the answer nor in what was thrown, whatever that is', async () => {
  const redact = ['card'];
  const { heard } = await shown(() => ({ card: '4111', sum: 5 }), { redact });
  assert.ok(!JSON.stringify(heard).includes('4111'));
  for (const thrown of [
    new RangeError('card 4111'),
    'card 4111',
    ['card 4111', 'is empty'],
    { message: 'card 4111' },
  ]) {
    const { heard: broken } = await shown(breaks(thrown), { redact });
    assert.ok(broken.why && !JSON.stringify(broken).includes('4111'), JSON.stringify(broken));
  }
});
