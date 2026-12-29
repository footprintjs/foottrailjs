import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Answer, Call } from '../actions/index.ts';
import { never, soon } from '../testing/index.ts';
import { NOT_DONE, turn } from './turn.ts';

const done = { ended: 'done', step: 'send#0', changes: {} } as const;
const now = { offers: [], notNow: [], happened: [], state: {} };
/** Asks for some things at once. Each of them is answered with what it asks for. */
async function answers(...given: Answer[]) {
  const heard: unknown[] = [];
  const calls = given.map((input): Call => ({ ask: 'send', input }));
  const all = await turn(calls, async ({ input }: any) => (heard.push(input), input), never);
  return { all, heard };
}

test('one after the other: the next begins when the one before it has ended', async () => {
  const order: unknown[] = [];
  const answer = async ({ ask }: Call) => {
    order.push(ask);
    await soon();
    order.push(`${ask} ended`);
    return { ...done, say: ask };
  };
  const all = await turn([{ ask: 'open' }, { ask: 'send' }], answer, never);
  assert.deepEqual(order, ['open', 'open ended', 'send', 'send ended']);
  assert.deepEqual(all, [{ ...done, say: 'open' }, { ...done, say: 'send' }]); // prettier-ignore
});

test('where it has to read an answer first, the rest was planned too early, and is not done', async () => {
  const stops: Answer[] = [
    { ...done, ended: 'failed' },
    { ...done, ended: 'no answer' },
    { refused: 'not now', why: ['No order'] },
    { ...done, now },
    now,
  ];
  for (const stop of stops) {
    const { all, heard } = await answers(done, stop, done, done);
    assert.deepEqual([all, heard], [[done, stop, NOT_DONE, NOT_DONE], [done, stop]], JSON.stringify(stop)); // prettier-ignore
  }
  assert.deepEqual(NOT_DONE, { refused: 'not done', why: ['Read the answer before this one first.'] });
});

test('a call is taken when its turn comes, so it can be made late', async () => {
  const order: unknown[] = [];
  async function* calls(): AsyncGenerator<Call> {
    for (const ask of ['open', 'send', 'pay']) {
      order.push(`makes ${ask}`);
      yield soon().then(() => ({ ask }));
    }
  }
  const failed: Answer = { ...done, ended: 'failed' };
  const all = await turn(calls(), async ({ ask }) => (order.push(ask), ask === 'send' ? failed : done), never);
  assert.deepEqual(order, ['makes open', 'open', 'makes send', 'send', 'makes pay']);
  assert.deepEqual(all, [done, failed, NOT_DONE]);
});

const noCall = { refused: 'no such action', why: ['Nobody can read this call.'] };
const broken = new Error('odd');

test('nobody can read one of the calls: it is no action, the app hears why, and what was done before keeps its answer', async () => {
  const faults: unknown[] = [];
  const read = async (call: any) => (call.input === 'odd' ? Promise.reject(broken) : done);
  const all = await turn([{ ask: 'open' }, { ask: 'send', input: 'odd' }, { ask: 'open' }], read, (fault) => faults.push(fault)); // prettier-ignore
  assert.deepEqual([all, faults], [[done, noCall, NOT_DONE], [broken]]);
});

test('one of the calls cannot even be made: that is the last answer, and none before it is lost', async () => {
  const faults: unknown[] = [];
  async function* calls(): AsyncGenerator<Call> {
    yield { ask: 'open' };
    throw broken;
  }
  const all = await turn(calls(), async () => ({ ...done, now }), (fault) => faults.push(fault)); // prettier-ignore
  assert.deepEqual([all, faults], [[{ ...done, now }, noCall], [broken]]);
});

test('when it cannot begin, nothing runs, and each call has its answer', async () => {
  const all = await turn([{ ask: 'open' }, {}], async () => assert.fail(), never, false);
  assert.deepEqual(all, [NOT_DONE, NOT_DONE]);
});

test('whoever wants nothing gets nothing', async () => {
  assert.deepEqual(await turn([], async () => assert.fail(), never), []);
});
