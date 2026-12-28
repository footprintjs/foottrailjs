import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action } from '../actions/index.ts';
import type { ActorInput } from '../actor/index.ts';
import { action, breaks, newCore, soon } from '../testing/index.ts';
import type { Core } from './core.ts';
import { press } from './press.ts';

const presses = (core: Core, given: Partial<Action> = {}, input?: unknown, by: ActorInput = 'user', name = 'send') =>
  press(core, { name, action: action(given), input }, by);

test('the function runs in the same moment, with the very input, and its answer comes back', () => {
  const { core, rows } = newCore();
  const input = { to: 'Ann' };
  const answer = {};
  const run = (given: unknown) => (assert.equal(given, input), answer);
  assert.equal(presses(core, { run, tells: () => ({ changes: { sent: true } }) }, input), answer);
  const { ended, changed, input: noted } = rows()[0];
  assert.deepEqual([ended, changed, noted], ['done', ['sent'], { to: 'Ann' }]);
});

test('a person is never stopped: what stood in the way stands beside the step', () => {
  const { core, rows } = newCore();
  const sent = () => 'sent';
  assert.equal(presses(core, { run: sent, needs: () => 'Choose an order first' }), 'sent');
  assert.equal(presses(core, { run: sent, check: () => ['Too much'] }), 'sent');
  assert.equal(presses(core, { run: sent, confirm: breaks() }), 'sent'); // the click is the yes
  assert.deepEqual(
    rows().map(({ against }) => against),
    [['Choose an order first'], ['Too much'], undefined],
  );
});

test('nothing that breaks beside the function stops a person', () => {
  const { core, faults, rows } = newCore();
  const odd = { needs: breaks('needs'), noted: breaks('noted'), run: () => 'sent', tells: breaks('tells') };
  assert.equal(presses(core, odd, 1), 'sent');
  core.listen(breaks('look'));
  assert.equal(presses(core, odd, 1), 'sent');
  assert.deepEqual(faults, ['needs', 'noted', 'tells', 'look', 'noted', 'tells', 'look']);
  assert.deepEqual(
    [rows()[0], rows().at(-1)!].map(({ ended, unseen, against }) => [ended, unseen, against]),
    [
      ['no answer', ['input'], ['The rule `needs` broke.']],
      ['no answer', ['input'], ['Nobody could read what happened meanwhile.']],
    ],
  );
});

test('not even the function of the app that hears of what broke', (t) => {
  t.mock.method(console, 'error', () => {});
  const { core, rows } = newCore({ onFault: breaks('worse') });
  core.listen(breaks());
  assert.equal(presses(core, { run: () => 'sent', check: breaks() }), 'sent');
  assert.equal(presses(core, { run: () => 'sent', check: breaks() }), 'sent');
  assert.equal(rows().at(-1)!.ended, 'done');
});

test('a wrong word for who it is, such as the event of a click, says that nobody knows', () => {
  const { core, faults, rows } = newCore();
  const click = { type: 'click', kind: 7 } as never;
  assert.equal(presses(core, { run: () => 'sent' }, undefined, click), 'sent');
  assert.deepEqual([rows()[0].by.kind, faults.length], ['unknown', 1]);
});

test('an error comes back as it is, with its cause, and the step says why', () => {
  const { core, rows } = newCore();
  const error = new Error('The bank said no', { cause: 'the bank' });
  assert.throws(
    () => presses(core, { run: breaks(error) }),
    (thrown) => thrown === error,
  );
  assert.deepEqual([rows()[0].ended, rows()[0].why], ['failed', 'The bank said no']);
});

test('what takes its time ends with its answer, and an error of it is not lost for the app', async () => {
  const { core, rows } = newCore();
  const error = new Error('cut');
  const sends = presses(core, { run: async () => 'sent' });
  const pays = presses(core, { run: async () => breaks(error)() });
  const ends = () => rows().map(({ ended }) => ended);
  assert.deepEqual(ends(), ['at work', 'at work']);
  assert.equal(await sends, 'sent');
  await assert.rejects(pays as Promise<unknown>, (thrown) => thrown === error);
  assert.deepEqual(ends(), ['done', 'failed']);
});

test('an agent does not press, as nobody would check it, and nothing runs without a function', async () => {
  const { core, rows } = newCore();
  assert.throws(() => presses(core, { run: () => assert.fail() }, undefined, 'agent'), TypeError);
  assert.throws(() => presses(core, { run: undefined }), TypeError);
  await soon();
  assert.deepEqual(rows(), []);
});
