import assert from 'node:assert/strict';
import { test } from 'node:test';
import { action, breaks, newCore, soon } from '../testing/index.ts';
import { refuse, start } from './wish.ts';

const by = { kind: 'user', saidBy: 'app' } as const;

test('the step begins with what the action says, what its rules looked at, and what stood in the way', () => {
  const { core, rows } = newCore({ start: { order: 'A', sum: 3 } });
  const noted = ({ to }: { to: string }) => ({ to });
  const own = { name: 'send', action: action({ reads: ['order'], noted }), by, input: { to: 'Ann', card: 1 } };
  start(core, own, ['sum'], ['Too much']).done({});
  const { does, input, against, reads } = rows()[0];
  assert.deepEqual([does, input, against, reads], ['Sends', { to: 'Ann' }, ['Too much'], ['sum', 'order']]);
});

test('when `noted` breaks, or says it later, nothing of the input is written down, and nobody is stopped', async () => {
  for (const noted of [breaks(), async () => breaks()()]) {
    const { core, faults, rows } = newCore();
    start(core, { name: 'send', action: action({ noted }), by, input: { card: 1 } }, []).done({});
    await soon();
    assert.deepEqual([rows()[0].input, rows()[0].unseen, faults.length], [undefined, ['input'], 1]);
  }
});

test('when nothing is done, the listeners hear why, and so does whoever asked', async () => {
  const { core, events } = newCore();
  const no = { refused: 'not now', why: ['Choose an order'] } as const;
  assert.equal(refuse(core, { name: 'send', by }, no), no);
  refuse(core, { name: 'send', by }, no, 'send#0');
  await soon();
  const heard = { type: 'refused', action: 'send', by, ...no };
  assert.deepEqual(events, [heard, { ...heard, id: 'send#0' }]);
});
