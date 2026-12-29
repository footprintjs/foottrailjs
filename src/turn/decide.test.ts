import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Confirm, Ended, Refusal } from '../actions/index.ts';
import { breaks, never } from '../testing/index.ts';
import { decide } from './decide.ts';

const sent: Ended = { ended: 'done', step: 'send#0', changes: {} };
const asks = (yes: Refusal['yes'] = async () => assert.fail()): Refusal => ({
  refused: 'needs a yes',
  why: ['Send it?'],
  yes,
});

test('a person gets the question. With a yes it goes on, and it is known who has said it', async () => {
  const heard: unknown[] = [];
  const question = asks(async (who) => (heard.push(who), sent));
  for (const who of ['user', { kind: 'user', id: 'Ann' }] as const)
    assert.equal(await decide(question, (why) => (heard.push(why), who), never), sent);
  assert.deepEqual(heard, [['Send it?'], 'user', ['Send it?'], { kind: 'user', id: 'Ann' }]);
});

test('without a yes nothing is done. Only `false` is a no: a window that was closed has said nothing', async () => {
  const nos: Confirm[] = [() => false, () => Promise.resolve(false as const)];
  const nothing: Confirm[] = [() => null, () => undefined, () => {}];
  for (const confirm of [...nos, ...nothing]) {
    const why = nos.includes(confirm) ? 'A person has said no' : 'Nobody has said yes';
    assert.deepEqual(await decide(asks(), confirm, never), { refused: 'needs a yes', why: [why] });
  }
});

test('when nobody could be asked, nobody has said no, and the app is told. So it is when nobody can take the yes', async () => {
  const wrong = asks(breaks('closed'));
  const all: [Refusal, Confirm][] = [[asks(), breaks('closed')], [asks(), async () => breaks('closed')()], [wrong, () => 'user']]; // prettier-ignore
  for (const [question, confirm] of all) {
    const faults: unknown[] = [];
    const heard = await decide(question, confirm, (fault) => faults.push(fault));
    assert.deepEqual([heard, faults], [{ refused: 'needs a yes', why: ['Nobody could ask a person'] }, ['closed']]);
  }
});
