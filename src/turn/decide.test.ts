import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Asked, Confirm, Ended, Refusal } from '../actions/index.ts';
import { breaks, never, soon } from '../testing/index.ts';
import { decide } from './decide.ts';

const call: Asked = { ask: 'send', input: { card: '4111' } };
const sent: Ended = { ended: 'done', step: 'send#0', changes: {} };
const asks = (yes: Refusal['yes'] = async () => assert.fail(), no: Refusal['no'] = () => {}): Refusal => ({
  refused: 'needs a yes',
  why: ['Send it?'],
  yes,
  no,
});

test('a person gets the question, and what it is about. With a yes it goes on, and it is known who has said it', async () => {
  const heard: unknown[] = [];
  const question = asks(async (who) => (heard.push(who), sent));
  for (const who of ['user', { kind: 'user', id: 'Ann' }] as const)
    assert.equal(await decide(question, (why, _, asked) => (heard.push(why, asked), who), call, never), sent);
  assert.deepEqual(heard, [['Send it?'], call, 'user', ['Send it?'], call, { kind: 'user', id: 'Ann' }]);
});

test('without a yes nothing is done. Only `false` is a no: a window that was closed has said nothing', async () => {
  const nos: Confirm[] = [() => false, () => Promise.resolve(false as const)];
  const nothing: Confirm[] = [() => null, () => undefined, () => {}];
  for (const confirm of [...nos, ...nothing]) {
    const why = nos.includes(confirm) ? 'A person has said no' : 'Nobody has said yes';
    assert.deepEqual(await decide(asks(), confirm, call, never), { refused: 'needs a yes', why: [why] });
  }
});

test('the action hears of a no, and only of a no', async () => {
  const nos: string[] = [];
  const question = asks(undefined, () => nos.push('no'));
  for (const confirm of [() => null, () => undefined, breaks('closed')])
    await decide(question, confirm, call, () => {});
  assert.deepEqual(nos, []);
  await decide(question, () => false, call, never);
  assert.deepEqual(nos, ['no']);
});

test('when nobody waits for it any more, the question ends without a yes. One that comes late changes nothing, but a no is heard: the action may have kept something for the yes', async () => {
  for (const [late, comes] of [
    ['user', []],
    [false, ['no']],
    [null, []],
  ] as const) {
    const heard: unknown[] = [];
    let answers!: (who: 'user' | false | null) => void;
    const question = asks(
      async (who) => (heard.push(who), sent),
      () => heard.push('no'),
    );
    const confirm: Confirm = (_, until) => (heard.push(until), new Promise((resolve) => (answers = resolve)));
    const gone = new AbortController();
    const decided = decide(question, confirm, call, never, gone.signal);
    gone.abort();
    assert.deepEqual(await decided, { refused: 'needs a yes', why: ['Nobody has said yes'] });
    answers(late);
    await soon();
    assert.deepEqual(heard, [gone.signal, ...comes], 'the app knows that it can take the question away');
  }
});

test('"no, and stop" is one click for a person: the action hears of the no, whichever of the two the app does first', async () => {
  for (const isStoppedFirst of [true, false]) {
    const [gone, nos]: [AbortController, string[]] = [new AbortController(), []];
    let says!: (who: false) => void;
    const confirm = () => new Promise<false>((resolve) => (says = resolve));
    const decided = decide(asks(undefined, () => nos.push('no')), confirm, call, never, gone.signal); // prettier-ignore
    if (isStoppedFirst) gone.abort();
    says(false);
    gone.abort();
    await decided;
    await soon();
    assert.deepEqual(nos, ['no']);
  }
});

test('when it is over before the question comes, nobody reads it at all', async () => {
  const none = { refused: 'needs a yes', why: ['Nobody has said yes'] };
  assert.deepEqual(await decide(asks(), () => assert.fail(), call, never, AbortSignal.abort()), none);
});

test('a yes that comes in the same moment is too late as well', async () => {
  const none = { refused: 'needs a yes', why: ['Nobody has said yes'] };
  for (const answer of [() => 'user' as const, async () => 'user' as const, () => new Promise<'user'>(() => {})]) {
    const gone = new AbortController();
    assert.deepEqual(
      await decide(asks(), () => (gone.abort(), answer()), call, never, gone.signal),
      none,
      'while it was asked',
    );
  }
});

test('once nobody waits any more nothing begins, however short after the yes that is', async () => {
  for (let ticks = 0; ticks < 9; ticks += 1) {
    const gone = new AbortController();
    const question = asks(async () => (assert.ok(!gone.signal.aborted, `${ticks} later`), sent));
    let says!: (who: 'user') => void;
    const decided = decide(question, () => new Promise((resolve) => (says = resolve)), call, never, gone.signal);
    await soon();
    says('user');
    for (let tick = 0; tick < ticks; tick += 1) await undefined;
    gone.abort();
    await decided;
  }
});

test('when nobody could be asked, nobody has said no, and the app is told. So it is when nobody can take the yes', async () => {
  const wrong = asks(breaks('closed'));
  const all: [Refusal, Confirm][] = [[asks(), breaks('closed')], [asks(), async () => breaks('closed')()], [wrong, () => 'user']]; // prettier-ignore
  for (const [question, confirm] of all) {
    const faults: unknown[] = [];
    const heard = await decide(question, confirm, call, (fault) => faults.push(fault));
    assert.deepEqual([heard, faults], [{ refused: 'needs a yes', why: ['Nobody could ask a person'] }, ['closed']]);
  }
});
